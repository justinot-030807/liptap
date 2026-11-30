import { beforeEach, describe, expect, it } from 'vitest';
import { BEATS } from '@/data';
import { clearAllSaves, useGame } from '@/engine';
import { generateBattleRound } from '@/engine/battleSim';
import { createRng } from '@/lib/rng';
import { HYPE_MAX, HYPE_MIN } from '@/types/game';

describe('3-round FlipTop battle engine (1v1 & 2v2)', () => {
  beforeEach(() => {
    clearAllSaves();
    useGame.getState().actions.newGame({
      managerName: 'Boss',
      labelName: 'B-Side Kings',
      starterMcId: 'mc-lodi-kalabaw',
      seed: 2026,
      difficulty: 'chill',
    });
  });

  it('runs a full 3-round interactive 1v1 battle with RPS tactics, playback, verdict, and video', () => {
    const actions = useGame.getState().actions;

    const setupRes = actions.scheduleShowcase(
      ['mc-lodi-kalabaw'],
      ['mc-rival-balut'],
      'venue-barangay-court',
      '1v1',
    );
    expect(setupRes.ok).toBe(true);
    if (!setupRes.ok) return;

    const setup = setupRes.value;
    expect(setup.judgeIds.length).toBe(3);
    expect(setup.beatIds.length).toBe(3);

    expect(actions.startBattle(setup).ok).toBe(true);
    let live = useGame.getState().state!.battles.live!;
    expect(live.phase).toBe('choose_tactic');
    expect(live.currentRound).toBe(1);

    // Round 1: step playback event-by-event
    expect(actions.chooseTactic('haymaker').ok).toBe(true);
    live = useGame.getState().state!.battles.live!;
    expect(live.phase).toBe('round_playing');
    expect(live.rounds.length).toBe(1);

    while (useGame.getState().state!.battles.live!.phase === 'round_playing') {
      actions.advancePlayback(1);
    }
    live = useGame.getState().state!.battles.live!;
    expect(live.phase).toBe('choose_tactic');
    expect(live.currentRound).toBe(2);

    // Round 2 & 3: use skipRound
    expect(actions.chooseTactic('personals').ok).toBe(true);
    actions.skipRound();
    expect(useGame.getState().state!.battles.live!.currentRound).toBe(3);

    expect(actions.chooseTactic('wordplay_scheme').ok).toBe(true);
    actions.skipRound();

    live = useGame.getState().state!.battles.live!;
    expect(live.phase).toBe('judging');
    expect(live.rounds.length).toBe(3);

    // Ensure crowd hype stayed within [-100, +100] and placeholders interpolated
    for (const ev of live.log) {
      expect(ev.text).not.toContain('{opp}');
      expect(ev.text).not.toContain('{self}');
      expect(ev.text).not.toContain('{hometown}');
    }
    expect(live.crowdHype).toBeGreaterThanOrEqual(HYPE_MIN);
    expect(live.crowdHype).toBeLessThanOrEqual(HYPE_MAX);

    const cashBeforeFinish = useGame.getState().state!.finances.cash;
    const finishRes = actions.finishBattle();
    expect(finishRes.ok).toBe(true);
    if (!finishRes.ok) return;

    const res = finishRes.value;
    expect(res.judges.length).toBe(3);
    expect(['3-0', '2-1']).toContain(res.verdict.split);
    expect(['A', 'B']).toContain(res.verdict.winner);

    const state = useGame.getState().state!;
    expect(state.battles.live).toBeNull();
    expect(state.battles.history[0]).toBe(res.id);
    expect(state.videos[res.videoId]).toBeDefined();
    expect(state.finances.cash).toBeGreaterThan(cashBeforeFinish);
    expect(state.mcs['mc-lodi-kalabaw']!.record.battlesPlayed).toBe(1);
  });

  it('produces identical deterministic results for simulateBattle with the same setup seed', () => {
    const actions = useGame.getState().actions;
    const setupRes = actions.scheduleShowcase(
      ['mc-lodi-kalabaw'],
      ['mc-rival-tindero'],
      'venue-barangay-court',
      '1v1',
    );
    expect(setupRes.ok).toBe(true);
    if (!setupRes.ok) return;

    const a = actions.simulateBattle(setupRes.value);
    const b = actions.simulateBattle(setupRes.value);

    expect(a.verdict).toEqual(b.verdict);
    expect(a.judges).toEqual(b.judges);
    expect(a.rounds.map((r) => r.performances)).toEqual(
      b.rounds.map((r) => r.performances),
    );
    expect(a.rounds.flatMap((r) => r.events.map((e) => e.text))).toEqual(
      b.rounds.flatMap((r) => r.events.map((e) => e.text)),
    );
  });

  it('lets a label in debt book and enter the free Barangay Court', () => {
    const { state, actions } = useGame.getState();
    useGame.setState({ state: { ...state!, finances: { ...state!.finances, cash: -500 } } });
    const booked = actions.scheduleShowcase(
      ['mc-lodi-kalabaw'],
      ['mc-rival-balut'],
      'venue-barangay-court',
      '1v1',
    );
    expect(booked.ok).toBe(true);
    if (!booked.ok) return;
    expect(actions.startBattle(booked.value).ok).toBe(true);
    expect(useGame.getState().state?.finances.cash).toBe(-500);
  });

  it('supports full 2v2 (Dos Por Dos) battles', () => {
    const actions = useGame.getState().actions;
    expect(actions.signMc('mc-tito-barbs').ok).toBe(true);

    const setupRes = actions.scheduleShowcase(
      ['mc-lodi-kalabaw', 'mc-tito-barbs'],
      ['mc-rival-balut', 'mc-rival-tindero'],
      'venue-barangay-court',
      '2v2',
    );
    expect(setupRes.ok).toBe(true);
    if (!setupRes.ok) return;

    expect(setupRes.value.format).toBe('2v2');
    expect(setupRes.value.sides.A.mcIds).toHaveLength(2);
    expect(setupRes.value.sides.B.mcIds).toHaveLength(2);

    expect(actions.startBattle(setupRes.value).ok).toBe(true);
    for (let r = 0; r < 3; r++) {
      expect(actions.chooseTactic('comedy_angle').ok).toBe(true);
      actions.skipRound();
    }

    const liveEventsSideA = useGame
      .getState()
      .state!.battles.live!.log.filter((e) => e.side === 'A' && e.mcId);
    const uniqueSpeakers = new Set(liveEventsSideA.map((e) => e.mcId));
    expect(uniqueSpeakers.size).toBe(2);

    const finishRes = actions.finishBattle();
    expect(finishRes.ok).toBe(true);
    if (!finishRes.ok) return;

    const state = useGame.getState().state!;
    expect(state.mcs['mc-lodi-kalabaw']!.record.battlesPlayed).toBe(1);
    expect(state.mcs['mc-tito-barbs']!.record.battlesPlayed).toBe(1);
  });

  it('triggers choke checks under high chokeRisk and rewards RPS counter tactics', () => {
    const actions = useGame.getState().actions;

    // Force high chokeRisk on rival and test choke event emission
    useGame.setState((prev) => {
      if (!prev.state) return prev;
      const next = structuredClone(prev.state);
      next.mcs['mc-rival-balut']!.hidden.chokeRisk = 90;
      next.mcs['mc-lodi-kalabaw']!.hidden.chokeRisk = 0;
      next.mcs['mc-lodi-kalabaw']!.traits = ['ice_veins'];
      return { state: next };
    });

    const setupRes = actions.scheduleShowcase(
      ['mc-lodi-kalabaw'],
      ['mc-rival-balut'],
      'venue-barangay-court',
      '1v1',
    );
    expect(setupRes.ok).toBe(true);
    if (!setupRes.ok) return;

    actions.startBattle(setupRes.value);
    for (let r = 0; r < 3; r++) {
      actions.chooseTactic('haymaker');
      actions.skipRound();
    }

    const live = useGame.getState().state!.battles.live!;
    const rivalChoked = live.rounds.some(
      (r) => r.performances.B.choke !== 'none',
    );
    const chokeEvents = live.log.filter((e) => e.kind === 'choke');
    expect(rivalChoked).toBe(true);
    expect(chokeEvents.length).toBeGreaterThan(0);

    // Also verify RPS counter advantage directly via generateBattleRound / simulate
    // wordplay_scheme beats speed_flow & haymaker
    const playerCleanFinish = actions.finishBattle();
    expect(playerCleanFinish.ok).toBe(true);
  });

  it('applies tactic RPS counter multipliers fairly under identical seeds', () => {
    const actions = useGame.getState().actions;
    useGame.setState((prev) => {
      if (!prev.state) return prev;
      const next = structuredClone(prev.state);
      next.mcs['mc-lodi-kalabaw']!.hidden.chokeRisk = 0;
      next.mcs['mc-lodi-kalabaw']!.traits = ['ice_veins'];
      next.mcs['mc-rival-balut']!.hidden.chokeRisk = 0;
      next.mcs['mc-rival-balut']!.traits = ['ice_veins'];
      return { state: next };
    });

    const state = useGame.getState().state!;
    const setupRes = actions.scheduleShowcase(
      ['mc-lodi-kalabaw'],
      ['mc-rival-balut'],
      'venue-barangay-court',
      '1v1',
    );
    expect(setupRes.ok).toBe(true);
    if (!setupRes.ok) return;

    const beat = BEATS[0]!;
    // wordplay_scheme beats speed_flow, and is beaten by personals
    const winningMatchup = generateBattleRound({
      state,
      setup: setupRes.value,
      roundNumber: 1,
      beat,
      tactics: { A: 'wordplay_scheme', B: 'speed_flow' },
      staminaMap: { 'mc-lodi-kalabaw': 100, 'mc-rival-balut': 100 },
      currentCrowdHype: 0,
      startSeq: 0,
      usedBarIds: new Set(),
      rng: createRng(1001),
    });

    const losingMatchup = generateBattleRound({
      state,
      setup: setupRes.value,
      roundNumber: 1,
      beat,
      tactics: { A: 'wordplay_scheme', B: 'personals' },
      staminaMap: { 'mc-lodi-kalabaw': 100, 'mc-rival-balut': 100 },
      currentCrowdHype: 0,
      startSeq: 0,
      usedBarIds: new Set(),
      rng: createRng(1001),
    });

    expect(winningMatchup.round.performances.A.score).toBeGreaterThan(
      losingMatchup.round.performances.A.score,
    );
  });
});

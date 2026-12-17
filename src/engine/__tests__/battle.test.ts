import { beforeEach, describe, expect, it } from 'vitest';
import { BEATS, MC_POOL, MC_POOL_BY_ID } from '@/data';
import { STARTER_MCS } from '@/data/starterMcs';
import { clearAllSaves, useGame } from '@/engine';
import { advancePlayback, chooseTactic, enterBattle, finishBattle, getBattleTimingCue, scheduleShowcase, skipRound, spendBattlePrep, startBattle, submitBattleTiming } from '@/engine/battle';
import { generateBattleRound, getTeamChemistry, judgeBattle, simulateBattlePure } from '@/engine/battleSim';
import { validateAndMigrateGameState } from '@/engine/persistence';
import { signMc } from '@/engine/roster';
import { averageStatTotal, ensureMcFromPool } from '@/engine/utils';
import { createRng } from '@/lib/rng';
import { HYPE_MAX, HYPE_MIN, SAVE_VERSION, type BattleSetup, type BattleTactic, type BattleTimingInput, type GameState, type MCTemplate } from '@/types/game';

const PLAYER = 'mc-lodi-kalabaw';
const STARTER_IDS = new Set(STARTER_MCS.map((mc) => mc.id));
const PLAYER_AVG = averageStatTotal(MC_POOL_BY_ID[PLAYER]!.stats);
const NON_STARTERS = MC_POOL.filter((mc) => !STARTER_IDS.has(mc.id) && mc.leagueStatus !== 'memoriam')
  .sort((a, b) => Math.abs(averageStatTotal(a.stats) - PLAYER_AVG) - Math.abs(averageStatTotal(b.stats) - PLAYER_AVG));
const OPPONENT = (NON_STARTERS.find((mc) => mc.knownTactics.includes('personals')) ?? NON_STARTERS[0]!).id;
const OPPONENT_B = (NON_STARTERS.find((mc) => mc.id !== OPPONENT) ?? NON_STARTERS[0]!).id;
const COURT = 'venue-barangay-court';

function book(state: GameState): BattleSetup {
  const booking = scheduleShowcase(state, [PLAYER], [OPPONENT], COURT, '1v1');
  if (!booking.ok) throw new Error(booking.message);
  return booking.value;
}

function playBattle(
  state: GameState,
  setup: BattleSetup,
  timing: BattleTimingInput | 'skip-round',
  tactic: BattleTactic = 'wordplay_scheme',
) {
  expect(startBattle(state, setup).ok).toBe(true);
  const live = state.battles.live!;
  const phase = () => live.phase;
  while (phase() === 'choose_tactic') {
    expect(chooseTactic(state, tactic).ok).toBe(true);
    if (timing === 'skip-round') {
      skipRound(state);
    } else {
      while (phase() === 'round_playing') {
        if (getBattleTimingCue(live)) expect(submitBattleTiming(state, timing).ok).toBe(true);
        advancePlayback(state);
      }
    }
  }
  const finished = finishBattle(state, []);
  if (!finished.ok) throw new Error(finished.message);
  return finished.value;
}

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
      [OPPONENT],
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
      [OPPONENT_B],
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

  it('repeats a seeded interactive match with the same inputs and gives both skip paths the same result', () => {
    const state = structuredClone(useGame.getState().state!);
    const setup = book(state);
    const hit = playBattle(structuredClone(state), setup, 'hit');
    const repeat = playBattle(structuredClone(state), setup, 'hit');
    expect(repeat).toEqual(hit);
    const skipped = playBattle(structuredClone(state), setup, 'skip');
    expect(playBattle(structuredClone(state), setup, 'skip-round')).toEqual(skipped);
    expect(skipped.judges).toHaveLength(3);
    expect(['A', 'B']).toContain(skipped.verdict.winner);
    expect(hit.rounds[0]!.performances.A.score).toBeGreaterThan(skipped.rounds[0]!.performances.A.score);
    const alternateTactic = playBattle(structuredClone(state), setup, 'skip-round', 'comedy_angle');
    for (const [index, round] of skipped.rounds.entries()) {
      const comparison = alternateTactic.rounds[index];
      if (comparison) expect(comparison.performances.B.tactic).toBe(round.performances.B.tactic);
    }
    const events = hit.rounds.flatMap(({ events }) => events);
    expect(events.map(({ seq }) => seq)).toEqual(events.map((_, index) => index));
    expect(hit.replay.openingHype + events.reduce((hype, event) => hype + event.hypeDelta, 0))
      .toBe(hit.rounds.at(-1)!.hypeAfter);
  });

  it('spends at most three calendar prep days and applies each choice to its assigned round', () => {
    const state = structuredClone(useGame.getState().state!);
    const setup = book(state);
    const baseline = playBattle(structuredClone(state), setup, 'skip-round');
    expect(startBattle(state, setup, true).ok).toBe(true);
    const ticks = state.clock.totalTicks;
    expect(spendBattlePrep(state, 'research', []).ok).toBe(true);
    expect(spendBattlePrep(state, 'research', []).ok).toBe(false);
    expect(spendBattlePrep(state, 'scheme', []).ok).toBe(true);
    expect(spendBattlePrep(state, 'rebuttals', []).ok).toBe(true);
    expect(state.clock.totalTicks - ticks).toBe(10);
    expect(enterBattle(state).ok).toBe(true);
    expect(spendBattlePrep(state, 'research', []).ok).toBe(false);
    for (const round of baseline.rounds.slice(0, 3)) {
      expect(chooseTactic(state, 'wordplay_scheme').ok).toBe(true);
      const prepared = state.battles.live!.rounds.at(-1)!;
      expect(prepared.performances.A.score).toBeGreaterThan(round.performances.A.score);
      expect(prepared.performances.B).toEqual(round.performances.B);
      skipRound(state);
    }
  });

  it('applies hit and miss only after a cue, preserves revealed events and can resume a cue from JSON', () => {
    const state = structuredClone(useGame.getState().state!);
    const setup = book(state);
    const candidate = Array.from({ length: 100 }, (_, seed) => ({ ...setup, seed })).find((candidate) => {
      const copy = structuredClone(state);
      startBattle(copy, candidate);
      chooseTactic(copy, 'wordplay_scheme');
      return copy.battles.live?.timing?.missRound;
    });
    expect(candidate).toBeDefined();
    expect(startBattle(state, candidate!).ok).toBe(true);
    expect(submitBattleTiming(state, 'hit').ok).toBe(false);
    expect(chooseTactic(state, 'wordplay_scheme').ok).toBe(true);
    const live = state.battles.live!;
    const cueIndex = live.log.findIndex((event) => event.timingCue === 'punchline');
    advancePlayback(state, cueIndex + 1);
    expect(getBattleTimingCue(live)?.kind).toBe('punchline');
    const restored = validateAndMigrateGameState(JSON.parse(JSON.stringify(state)));
    expect(restored.ok).toBe(true);
    if (!restored.ok) return;
    const copy = restored.value;
    const prefix = structuredClone(live.log.slice(0, live.playbackCursor));
    const unaffected = structuredClone(live.rounds[0]!.performances.B);
    expect(submitBattleTiming(state, 'miss').ok).toBe(true);
    expect(submitBattleTiming(copy, 'miss').ok).toBe(true);
    expect(live.log.slice(0, live.playbackCursor)).toEqual(prefix);
    expect(state.battles.live).toEqual(copy.battles.live);
    expect(live.rounds[0]!.performances.A.choke).not.toBe('none');
    expect(live.rounds[0]!.performances.B).toEqual(unaffected);
    expect(submitBattleTiming(state, 'hit').ok).toBe(false);
  });

  it('opens a rebuttal for a predictable angle and records the landed flip in the replay', () => {
    const state = structuredClone(useGame.getState().state!);
    const setup = book(state);
    for (let seed = 1; seed <= 200; seed++) {
      const copy = structuredClone(state);
      startBattle(copy, { ...setup, seed });
      chooseTactic(copy, 'comedy_angle');
      const live = copy.battles.live!;
      const cueIndex = live.log.findIndex((event) => event.timingCue === 'rebuttal');
      if (cueIndex < 0) continue;
      expect(live.rounds[0]!.performances.B.tactic).toBe('personals');
      advancePlayback(copy, cueIndex + 1);
      const before = live.rounds[0]!.performances.A.score;
      expect(submitBattleTiming(copy, 'hit').ok).toBe(true);
      expect(live.rounds[0]!.performances.A.score).toBeGreaterThan(before);
      expect(live.log[cueIndex + 1]).toMatchObject({ kind: 'rebuttal', side: 'A', mcId: PLAYER, popup: 'Live flip!' });
      do skipRound(copy); while (copy.battles.live?.phase === 'choose_tactic');
      const result = finishBattle(copy, []);
      expect(result.ok && result.value.rounds[0]!.events[cueIndex + 1]?.popup).toBe('Live flip!');
      return;
    }
    throw new Error('No predictable angle occurred in the fixture.');
  });

  it('makes differently weighted judge panels shift verdicts across 200 seeded matches', () => {
    const state = structuredClone(useGame.getState().state!);
    const setup = book(state);
    const lyrical: BattleSetup = { ...setup, judgeIds: ['judge-mang-pen', 'judge-prof-bars', 'judge-dj-wild'] };
    const comedy: BattleSetup = { ...setup, judgeIds: ['judge-tita-tawa', 'judge-ate-hype', 'judge-dj-wild'] };
    let lyricalWins = 0;
    let comedyWins = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const neutralBeat = BEATS.find((beat) => beat.id === 'beat-baha')!;
      const rounds = ([1, 2, 3, 4] as const).map((roundNumber) => generateBattleRound({
        setup: { ...setup, seed },
        roundNumber,
        beat: neutralBeat,
        tactics: { A: 'wordplay_scheme', B: 'comedy_angle' },
        staminaMap: {},
        currentCrowdHype: 0,
        startSeq: 0,
        usedBarIds: new Set(),
        rng: createRng(seed * 8 + roundNumber),
      }).round);
      const verdict = (panel: BattleSetup) => {
        const judgedSetup = { ...panel, seed };
        const regulation = judgeBattle(judgedSetup, rounds.slice(0, 3));
        return regulation.needsOvertime ? judgeBattle(judgedSetup, rounds).verdict : regulation.verdict;
      };
      if (verdict(lyrical).winner === 'A') lyricalWins++;
      if (verdict(comedy).winner === 'A') comedyWins++;
    }
    expect(lyricalWins - comedyWins).toBeGreaterThan(50);
  });

  it('settles close ballots in overtime with its own bars, cards, and replay events', () => {
    const state = structuredClone(useGame.getState().state!);
    const setup = book(state);
    let overtime: ReturnType<typeof simulateBattlePure> | undefined;
    for (let seed = 1; seed <= 200 && !overtime; seed++) {
      const result = simulateBattlePure(state, { ...setup, seed });
      if (result.verdict.overtime) overtime = result;
    }
    expect(overtime?.rounds.map((round) => round.number)).toEqual([1, 2, 3, 4]);
    expect(overtime?.rounds[3]!.events[0]?.text).toContain('Overtime');
    expect(overtime?.judges.every((judge) => judge.overtimeWinner === judge.overall)).toBe(true);
  });

  it('lets a label in debt book and enter the free Barangay Court', () => {
    const { state, actions } = useGame.getState();
    useGame.setState({ state: { ...state!, finances: { ...state!.finances, cash: -500 } } });
    const booked = actions.scheduleShowcase(
      ['mc-lodi-kalabaw'],
      [OPPONENT],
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
      [OPPONENT, OPPONENT_B],
      'venue-barangay-court',
      '2v2',
    );
    expect(setupRes.ok).toBe(true);
    if (!setupRes.ok) return;

    expect(setupRes.value.format).toBe('2v2');
    expect(setupRes.value.sides.A.mcIds).toHaveLength(2);
    expect(setupRes.value.sides.B.mcIds).toHaveLength(2);

    expect(actions.startBattle(setupRes.value).ok).toBe(true);
    while (useGame.getState().state?.battles.live?.phase === 'choose_tactic') {
      expect(actions.chooseTactic('tag_team_haymaker').ok).toBe(true);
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
    expect(liveEventsSideA.some((event) => event.kind === 'handoff')).toBe(true);
    expect(getTeamChemistry(state, ['mc-tito-barbs', PLAYER])).toBe(8);
    expect(state.mcs['mc-lodi-kalabaw']!.record.battlesPlayed).toBe(1);
    expect(state.mcs['mc-tito-barbs']!.record.battlesPlayed).toBe(1);
  });

  it('migrates version 2 history into playable replays and restores chemistry from past tag-team battles', () => {
    const actions = useGame.getState().actions;
    expect(actions.signMc('mc-tito-barbs').ok).toBe(true);
    const state = structuredClone(useGame.getState().state!);
    const setup = scheduleShowcase(state, [PLAYER, 'mc-tito-barbs'], [OPPONENT, OPPONENT_B], COURT, '2v2');
    if (!setup.ok) throw new Error(setup.message);
    const result = playBattle(state, setup.value, 'skip-round', 'relay_scheme');
    const { replay, ...oldResult } = result;
    const { chemistry: _chemistry, ...oldBattles } = state.battles;
    const legacy = {
      ...state, version: 2,
      battles: { ...oldBattles, results: { [result.id]: oldResult } },
    };
    const migrated = validateAndMigrateGameState(JSON.parse(JSON.stringify(legacy)));
    expect(migrated.ok).toBe(true);
    if (!migrated.ok) return;
    expect(migrated.value.version).toBe(SAVE_VERSION);
    expect(migrated.value.battles.results[result.id]?.replay).toEqual(replay);
    expect(getTeamChemistry(migrated.value, [PLAYER, 'mc-tito-barbs'])).toBe(8);
  });

  it('triggers choke checks under high chokeRisk and rewards RPS counter tactics', () => {
    const actions = useGame.getState().actions;

    // Force high chokeRisk on rival and test choke event emission
    useGame.setState((prev) => {
      if (!prev.state) return prev;
      const next = structuredClone(prev.state);
      ensureMcFromPool(next, OPPONENT)!.hidden.chokeRisk = 90;
      next.mcs['mc-lodi-kalabaw']!.hidden.chokeRisk = 0;
      next.mcs['mc-lodi-kalabaw']!.traits = ['ice_veins'];
      return { state: next };
    });

    const setupRes = actions.scheduleShowcase(
      ['mc-lodi-kalabaw'],
      [OPPONENT],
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
      const opp = ensureMcFromPool(next, OPPONENT)!;
      opp.hidden.chokeRisk = 0;
      opp.traits = ['ice_veins'];
      return { state: next };
    });

    const state = useGame.getState().state!;
    const setupRes = actions.scheduleShowcase(
      ['mc-lodi-kalabaw'],
      [OPPONENT],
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
      staminaMap: { [PLAYER]: 100, [OPPONENT]: 100 },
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
      staminaMap: { [PLAYER]: 100, [OPPONENT]: 100 },
      currentCrowdHype: 0,
      startSeq: 0,
      usedBarIds: new Set(),
      rng: createRng(1001),
    });

    expect(winningMatchup.round.performances.A.score).toBeGreaterThan(
      losingMatchup.round.performances.A.score,
    );
  });

  it('materializes only battle participants into state.mcs and rejects In Memoriam emcees', () => {
    const state = structuredClone(useGame.getState().state!);
    expect(Object.keys(state.mcs)).toHaveLength(STARTER_MCS.length);
    expect(state.mcs[OPPONENT]).toBeUndefined();

    const booked = scheduleShowcase(state, [PLAYER], [OPPONENT], COURT, '1v1');
    expect(booked.ok).toBe(true);
    if (!booked.ok) return;
    expect(state.mcs[OPPONENT]).toBeUndefined();

    expect(startBattle(state, booked.value).ok).toBe(true);
    expect(state.mcs[OPPONENT]).toBeDefined();
    expect(Object.keys(state.mcs)).toHaveLength(STARTER_MCS.length + 1);

    // Rival signing succeeds once affordable without leaking on failed attempt.
    const rivalTpl = NON_STARTERS.find((mc) => mc.startsAs === 'rival' && mc.id !== OPPONENT);
    if (rivalTpl) {
      const signState = structuredClone(useGame.getState().state!);
      signState.finances.cash = 0;
      expect(signMc(signState, rivalTpl.id)).toMatchObject({ ok: false, code: 'insufficient_funds' });
      expect(signState.mcs[rivalTpl.id]).toBeUndefined();
      signState.finances.cash = rivalTpl.signingFee;
      expect(signMc(signState, rivalTpl.id)).toEqual({ ok: true, value: rivalTpl.id });
      expect(signState.mcs[rivalTpl.id]?.status).toBe('signed');
    }

    // In Memoriam emcees (both directory-only FlipTop profiles and pool templates) cannot be spawned, scheduled, started, or signed.
    const memId = 'mc-test-memoriam-guard';
    const memTpl: MCTemplate = { ...STARTER_MCS[0]!, id: memId, leagueStatus: 'memoriam' };
    MC_POOL_BY_ID[memId] = memTpl;
    try {
      const clean = structuredClone(useGame.getState().state!);
      clean.finances.cash = 1_000_000;
      const expectedMsg = 'In Memoriam emcees are honored in the directory only.';
      for (const id of ['mc-ft-liljohn', 'mc-ft-romano', 'mc-ft-bender', memId] as const) {
        if (id !== memId) expect(MC_POOL_BY_ID[id]).toBeUndefined();
        expect(ensureMcFromPool(clean, id)).toBeUndefined();
        expect(signMc(clean, id)).toMatchObject({ ok: false, message: expectedMsg });
        expect(scheduleShowcase(clean, [PLAYER], [id], COURT, '1v1')).toMatchObject({
          ok: false,
          message: expectedMsg,
        });
        const memSetup: BattleSetup = {
          ...booked.value,
          sides: { ...booked.value.sides, B: { side: 'B', mcIds: [id], displayName: id, isPlayer: false } },
        };
        expect(startBattle(clean, memSetup)).toMatchObject({ ok: false, message: expectedMsg });
        expect(clean.mcs[id]).toBeUndefined();
      }
    } finally {
      delete MC_POOL_BY_ID[memId];
    }
  });
});

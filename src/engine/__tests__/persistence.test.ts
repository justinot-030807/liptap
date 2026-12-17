import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearAllSaves, useGame } from '@/engine';
import { ISABUHAY_ID } from '@/data/balance';
import { SAVE_VERSION } from '@/types/game';
import { cancelAutosave, flushAutosave } from '@/engine/autosave';
import { AUTOSAVE_ROTATIONS_KEY, slotKey } from '@/engine/saveKeys';
import { validateAndMigrateGameState } from '@/engine/persistence';

describe('save, load, delete, export & import persistence', () => {
  beforeEach(() => {
    clearAllSaves();
  });
  afterEach(() => {
    cancelAutosave();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('saves, lists, loads, and deletes save slots cleanly', () => {
    const actions = useGame.getState().actions;
    actions.newGame({
      managerName: 'Ate Grace',
      labelName: 'Manila Bay Records',
      starterMcId: 'mc-kid-bagyo',
      seed: 555,
      difficulty: 'standard',
    });

    actions.tick(10);
    const saveRes = actions.save('slot-1');
    expect(saveRes.ok).toBe(true);
    if (!saveRes.ok) return;

    expect(saveRes.value.slotId).toBe('slot-1');
    expect(saveRes.value.labelName).toBe('Manila Bay Records');

    const list = actions.listSaves();
    expect(list.some((s) => s.slotId === 'slot-1')).toBe(true);

    // Mutate current game further, then load slot-1 back
    actions.tick(24);
    expect(useGame.getState().state!.clock.totalTicks).toBe(34);

    const loadRes = actions.load('slot-1');
    expect(loadRes.ok).toBe(true);
    expect(useGame.getState().state!.clock.totalTicks).toBe(10);

    const delRes = actions.deleteSave('slot-1');
    expect(delRes.ok).toBe(true);
    expect(actions.listSaves().some((s) => s.slotId === 'slot-1')).toBe(false);
  });

  it('exports and imports JSON save files with full deterministic fidelity', () => {
    const actions = useGame.getState().actions;
    actions.newGame({
      managerName: 'Boss Marco',
      labelName: 'Cubao Basement',
      starterMcId: 'mc-pluma-verde',
      seed: 31415,
      difficulty: 'standard',
    });

    actions.tick(12);
    const exported = actions.exportSave();
    expect(exported.format).toBe('liptap-save');
    expect(exported.version).toBe(SAVE_VERSION);

    const serialized = JSON.stringify(exported);

    // Run 24 ticks from original state
    actions.tick(24);
    const expectedCash = useGame.getState().state!.finances.cash;
    const expectedRng = useGame.getState().state!.rngState;

    // Import exported JSON string & run same 24 ticks
    const imp = actions.importSave(serialized);
    expect(imp.ok).toBe(true);
    expect(useGame.getState().state!.clock.totalTicks).toBe(12);

    actions.tick(24);
    expect(useGame.getState().state!.finances.cash).toBe(expectedCash);
    expect(useGame.getState().state!.rngState).toBe(expectedRng);
  });

  it('rejects malformed, wrong-format, or unsupported-version imports', () => {
    const actions = useGame.getState().actions;

    expect(actions.importSave(null).ok).toBe(false);
    expect(actions.importSave('{bad json').ok).toBe(false);
    expect(
      actions.importSave({
        format: 'other-game',
        version: 1,
        state: {},
      }).ok,
    ).toBe(false);
    expect(
      actions.importSave({
        format: 'liptap-save',
        version: 999,
        state: {},
      }).ok,
    ).toBe(false);
    expect(
      actions.importSave({
        format: 'liptap-save',
        version: 1,
        state: { meta: {} },
      }).ok,
    ).toBe(false);
  });

  it('rejects a save missing a collection the studio needs to render', () => {
    const { actions } = useGame.getState();
    actions.newGame({
      managerName: 'Boss',
      labelName: 'Court Records',
      starterMcId: 'mc-kid-bagyo',
      difficulty: 'standard',
    });
    const file = actions.exportSave();
    const malformed = {
      ...file,
      state: { ...file.state, training: { ...file.state.training, active: null } },
    };
    expect(actions.importSave(malformed).ok).toBe(false);
  });

  it('retains the latest three autosave backups and restores the newest valid one', () => {
    const storage = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    });
    const { actions } = useGame.getState();
    actions.newGame({
      managerName: 'Boss',
      labelName: 'Backup Records',
      starterMcId: 'mc-kid-bagyo',
      difficulty: 'standard',
      seed: 12,
    });
    for (let i = 0; i < 4; i++) {
      actions.tick();
      expect(actions.save('auto').ok).toBe(true);
    }
    const rotations = JSON.parse(storage.get(AUTOSAVE_ROTATIONS_KEY)!) as string[];
    expect(rotations.map((backup) => JSON.parse(backup).state.clock.totalTicks)).toEqual([3, 2, 1]);

    storage.set(slotKey('auto'), '{damaged');
    expect(actions.listSaves()).toEqual([expect.objectContaining({ recovered: true })]);
    expect(actions.load('auto').ok).toBe(true);
    expect(useGame.getState().state?.clock.totalTicks).toBe(3);
    expect(actions.listSaves()[0]?.recovered).toBeUndefined();

    storage.set(slotKey('auto'), '{damaged again');
    storage.set(AUTOSAVE_ROTATIONS_KEY, JSON.stringify(['damaged', ...rotations.slice(1)]));
    expect(actions.load('auto').ok).toBe(true);
    expect(useGame.getState().state?.clock.totalTicks).toBe(2);
    expect(actions.deleteSave('auto').ok).toBe(true);
    expect(actions.load('auto')).toMatchObject({ ok: false, code: 'not_found' });
  });

  it('coalesces changes, flushes the latest tick, and clears the queue on load', () => {
    vi.useFakeTimers();
    const storage = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    });
    const { actions } = useGame.getState();
    actions.newGame({
      managerName: 'Boss',
      labelName: 'Throttle Records',
      starterMcId: 'mc-kid-bagyo',
      difficulty: 'standard',
      seed: 21,
    });
    const saved = () => JSON.parse(storage.get(slotKey('auto'))!);
    // Unlock fast-forward (T5) so 2x/3x speed changes persist and coalesce.
    useGame.setState((prev) => ({
      state: prev.state ? { ...prev.state, studio: { ...prev.state.studio, tier: 5 } } : null,
    }));
    actions.setSpeed(2);
    actions.setSpeed(3);
    actions.tick(3);
    vi.advanceTimersByTime(4_999);
    expect(saved().state.clock.totalTicks).toBe(0);
    vi.advanceTimersByTime(1);
    expect(saved().state.clock).toMatchObject({ totalTicks: 3, speed: 3 });
    actions.tick();
    expect(flushAutosave()?.ok).toBe(true);
    expect(saved().state.clock.totalTicks).toBe(4);
    actions.setSpeed(1);
    expect(actions.load('auto').ok).toBe(true);
    vi.advanceTimersByTime(5_000);
    expect(saved().state.clock.speed).toBe(3);
  });

  it('clamps locked fast-forward speed on load/import and preserves it once unlocked', () => {
    const { actions } = useGame.getState();
    actions.newGame({
      managerName: 'Boss',
      labelName: 'Clamp Records',
      starterMcId: 'mc-kid-bagyo',
      difficulty: 'standard',
      seed: 33,
    });

    const lockedExport = actions.exportSave();
    lockedExport.state.clock.speed = 3;
    lockedExport.state.clock.paused = true;
    expect(actions.importSave(lockedExport).ok).toBe(true);
    expect(useGame.getState().state!.clock).toMatchObject({ speed: 1, paused: true });

    const lockedUnpaused = actions.exportSave();
    lockedUnpaused.state.clock.speed = 2;
    lockedUnpaused.state.clock.paused = false;
    expect(actions.importSave(lockedUnpaused).ok).toBe(true);
    expect(useGame.getState().state!.clock).toMatchObject({ speed: 1, paused: false });

    const unlockedTier5 = actions.exportSave();
    unlockedTier5.state.studio.tier = 5;
    unlockedTier5.state.clock.speed = 3;
    expect(actions.importSave(unlockedTier5).ok).toBe(true);
    expect(useGame.getState().state!.clock.speed).toBe(3);

    const unlockedTrophy = actions.exportSave();
    unlockedTrophy.state.studio.tier = 1;
    unlockedTrophy.state.clock.speed = 3;
    unlockedTrophy.state.tournaments.trophies.push({
      id: 'tr-isa',
      tournamentDefId: ISABUHAY_ID,
      tournamentInstanceId: 'ti-isa',
      name: 'Isabuhay Championship Belt',
      year: 1,
      mcIds: ['mc-kid-bagyo'],
      awardedOn: { year: 1, month: 11, week: 4 },
    });
    expect(actions.importSave(unlockedTrophy).ok).toBe(true);
    expect(useGame.getState().state!.clock.speed).toBe(3);

    const unlockedNgPlus = actions.exportSave();
    unlockedNgPlus.state.studio.tier = 1;
    unlockedNgPlus.state.tournaments.trophies = [];
    unlockedNgPlus.state.career.generation = 1;
    unlockedNgPlus.state.clock.speed = 2;
    expect(actions.importSave(unlockedNgPlus).ok).toBe(true);
    expect(useGame.getState().state!.clock.speed).toBe(2);
  });

  it('migrates v4 saves to v5 by pruning unreferenced removed fictional MCs and clamping speed', () => {
    const { actions } = useGame.getState();
    actions.newGame({
      managerName: 'Boss',
      labelName: 'Migrate Records',
      starterMcId: 'mc-kid-bagyo',
      difficulty: 'standard',
      seed: 44,
    });
    const base = actions.exportSave().state;
    const starter = base.mcs['mc-kid-bagyo']!;
    const templateMc = (id: string) => ({
      ...structuredClone(starter),
      id,
      status: 'rival' as const,
      contract: null,
      rivalries: {},
      xp: 0,
      equippedGear: {},
      record: { wins: 0, losses: 0, koWins: 0, championships: 0, battlesPlayed: 0, totalViews: 0, bestStreak: 0, currentStreak: 0 },
    });

    const v4 = structuredClone(base) as unknown as Record<string, unknown> & typeof base;
    (v4 as { version: number }).version = 4;
    v4.clock.speed = 3;
    v4.mcs['mc-kid-bagyo']!.hometown = 'Davao del Sur';
    v4.mcs['mc-kid-bagyo']!.record.draws = 1;
    v4.mcs['mc-legacy-untouched'] = templateMc('mc-legacy-untouched');
    v4.mcs['mc-legacy-signed'] = {
      ...templateMc('mc-legacy-signed'),
      status: 'signed',
      contract: { salary: 500, signedOn: { year: 1, month: 1, week: 1 }, lengthWeeks: 52, revenueShare: 0.2 },
    };
    v4.rosterOrder.push('mc-legacy-signed');
    v4.mcs['mc-legacy-rival'] = templateMc('mc-legacy-rival');
    v4.mcs['mc-kid-bagyo']!.rivalries['mc-legacy-rival'] = { heat: 30 };
    v4.mcs['mc-legacy-battled'] = templateMc('mc-legacy-battled');
    v4.battles.history = ['res-legacy'];
    v4.battles.results['res-legacy'] = {
      id: 'res-legacy',
      setup: {
        id: 'btl-legacy',
        format: '1v1',
        venueId: 'venue-barangay-court',
        date: { year: 1, month: 1, week: 1 },
        sides: {
          A: { side: 'A', mcIds: ['mc-kid-bagyo'], displayName: 'Kid Bagyo', isPlayer: true },
          B: { side: 'B', mcIds: ['mc-legacy-battled'], displayName: 'Legacy', isPlayer: false },
        },
        isTitleMatch: false,
        judgeIds: ['judge-mang-pen', 'judge-ate-hype', 'judge-doc-flow'],
        beatIds: ['beat-acapella', 'beat-acapella', 'beat-acapella'],
        seed: 1,
      },
      rounds: [],
      judges: [],
      crowd: { hypeByRound: [0, 0, 0], favorite: 'A', peakHype: 0 },
      verdict: { winner: 'A', split: '3-0', bodybag: true, callout: '3-0!' },
      rewards: { purse: 0, xpByMc: {}, cloutByMc: {}, labelFame: 0 },
      videoId: 'vid-legacy',
      replay: { openingHype: 0 },
    };

    const migrated = validateAndMigrateGameState(v4);
    expect(migrated.ok).toBe(true);
    if (!migrated.ok) return;
    expect(migrated.value.version).toBe(5);
    expect(migrated.value.clock.speed).toBe(1);
    expect(migrated.value.mcs['mc-kid-bagyo']!.hometown).toBe('Davao del Sur');
    expect(migrated.value.mcs['mc-kid-bagyo']!.record.draws).toBe(1);
    expect(migrated.value.mcs['mc-legacy-untouched']).toBeUndefined();
    expect(migrated.value.mcs['mc-legacy-signed']).toBeDefined();
    expect(migrated.value.mcs['mc-legacy-rival']).toBeDefined();
    expect(migrated.value.mcs['mc-legacy-battled']).toBeDefined();

    // Reject negative draws.
    const badDraws = actions.exportSave();
    badDraws.state.mcs['mc-kid-bagyo']!.record.draws = -1;
    expect(actions.importSave(badDraws).ok).toBe(false);
  });
});

import { beforeEach, describe, expect, it } from 'vitest';
import { clearAllSaves, useGame } from '@/engine';
import { SAVE_VERSION } from '@/types/game';

describe('save, load, delete, export & import persistence', () => {
  beforeEach(() => {
    clearAllSaves();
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
});

import type { GameState } from '@/types/game';
import { saveToSlot } from './persistence';

const AUTOSAVE_INTERVAL_MS = 5_000;
let pending: GameState | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;

function clearTimer(): void {
  clearTimeout(timer);
  timer = undefined;
}

export function cancelAutosave(): void {
  clearTimer();
  pending = undefined;
}

export function flushAutosave() {
  clearTimer();
  if (!pending) return;
  const result = saveToSlot(pending, 'auto');
  if (result.ok) pending = undefined;
  return result;
}

export function queueAutosave(state: GameState, mode: 'throttled' | 'immediate' | 'flush-only' = 'throttled') {
  if (!state.settings.autosave) {
    cancelAutosave();
    return;
  }
  pending = state;
  if (mode === 'immediate') return flushAutosave();
  if (mode === 'throttled' && timer === undefined) {
    timer = setTimeout(flushAutosave, AUTOSAVE_INTERVAL_MS);
  }
}

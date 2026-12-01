import type { SaveSlotId } from '@/types/game';

export const SAVE_SLOTS: SaveSlotId[] = ['auto', 'slot-1', 'slot-2', 'slot-3'];
export const AUTOSAVE_ROTATIONS_KEY = 'liptap:save:auto:rotations:v1';
export const slotKey = (slot: SaveSlotId) => `liptap:save:${slot}:v1`;

export function hasStoredSaveSlots(): boolean {
  try {
    return localStorage.getItem(AUTOSAVE_ROTATIONS_KEY) !== null
      || SAVE_SLOTS.some((id) => localStorage.getItem(slotKey(id)) !== null);
  } catch {
    return false;
  }
}

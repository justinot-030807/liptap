import type { ActionResult } from '@/types/actions';
import {
  SAVE_VERSION,
  type GameState,
  type SaveFile,
  type SaveMigrations,
  type SaveSlotId,
  type SaveSlotSummary,
} from '@/types/game';
import { cloneState, err, ok, okVoid } from './utils';

const INDEX_KEY = 'liptap:saves:index:v1';
const slotKey = (slot: SaveSlotId) => `liptap:save:${slot}:v1`;

const memoryStorage = new Map<string, string>();

function readStorage(key: string): string | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage.getItem(key);
    }
  } catch {
    // Fallback to memory storage when localStorage is blocked
  }
  return memoryStorage.get(key) ?? null;
}

function writeStorage(key: string, value: string): void {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      globalThis.localStorage.setItem(key, value);
      return;
    }
  } catch {
    // Fallback to memory storage
  }
  memoryStorage.set(key, value);
}

function removeStorage(key: string): void {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      globalThis.localStorage.removeItem(key);
      return;
    }
  } catch {
    // Fallback to memory storage
  }
  memoryStorage.delete(key);
}

/** Migration table keyed by source save version. */
export const SAVE_MIGRATIONS: SaveMigrations = {};

function readIndex(): Partial<Record<SaveSlotId, SaveSlotSummary>> {
  const raw = readStorage(INDEX_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Partial<Record<SaveSlotId, SaveSlotSummary>>;
    }
  } catch {
    // Corrupted index; rebuild lazily
  }
  return {};
}

function writeIndex(index: Partial<Record<SaveSlotId, SaveSlotSummary>>): void {
  writeStorage(INDEX_KEY, JSON.stringify(index));
}

export function buildSaveSummary(state: GameState, slotId: SaveSlotId): SaveSlotSummary {
  return {
    slotId,
    version: state.version,
    savedAt: new Date().toISOString(),
    labelName: state.studio.labelName,
    managerName: state.meta.managerName,
    date: { ...state.clock.date },
    cash: state.finances.cash,
    labelFame: state.studio.labelFame,
    rosterSize: state.rosterOrder.length,
    playTimeSeconds: state.meta.playTimeSeconds,
  };
}

function isObject(v: unknown): v is Record<string, unknown> {
  return Boolean(v && typeof v === 'object' && !Array.isArray(v));
}

export function validateAndMigrateGameState(raw: unknown): ActionResult<GameState> {
  if (!isObject(raw)) {
    return err('invalid_input', 'Hindi wasto ang save state format.');
  }

  let version = typeof raw.version === 'number' ? raw.version : 0;
  let current: unknown = raw;

  if (version < 1 || version > SAVE_VERSION) {
    return err('invalid_input', `Hindi suportado ang save version (${String(raw.version)}).`);
  }

  while (version < SAVE_VERSION) {
    const migrate = SAVE_MIGRATIONS[version];
    if (!migrate) {
      return err('invalid_input', `Walang migration mula sa version ${version}.`);
    }
    current = migrate(current);
    version += 1;
  }

  if (!isObject(current)) {
    return err('invalid_input', 'Sira ang migrated save data.');
  }

  const requiredObjects = [
    'meta',
    'clock',
    'finances',
    'studio',
    'mcs',
    'training',
    'battles',
    'videos',
    'tournaments',
    'inventory',
    'unlocks',
    'lifetime',
    'settings',
  ];

  for (const key of requiredObjects) {
    if (!isObject(current[key])) {
      return err('invalid_input', `Kulang ang "${key}" sa save file.`);
    }
  }

  if (!Array.isArray(current.rosterOrder)) {
    return err('invalid_input', 'Kulang ang rosterOrder sa save file.');
  }
  if (!Array.isArray(current.calendar) || !Array.isArray(current.notifications)) {
    return err('invalid_input', 'Kulang ang calendar o notifications sa save file.');
  }

  const clock = current.clock as Record<string, unknown>;
  if (!isObject(clock.date) || typeof clock.totalTicks !== 'number') {
    return err('invalid_input', 'Hindi wasto ang game clock sa save file.');
  }

  const finances = current.finances as Record<string, unknown>;
  if (typeof finances.cash !== 'number' || !Array.isArray(finances.ledger)) {
    return err('invalid_input', 'Hindi wasto ang finances sa save file.');
  }

  const studio = current.studio as Record<string, unknown>;
  if (
    typeof studio.labelName !== 'string' ||
    typeof studio.tier !== 'number' ||
    !Array.isArray(studio.stations) ||
    !Array.isArray(studio.staff)
  ) {
    return err('invalid_input', 'Hindi wasto ang studio data sa save file.');
  }

  return ok(cloneState(current as unknown as GameState));
}

export function saveToSlot(state: GameState | null, slot: SaveSlotId): ActionResult<SaveSlotSummary> {
  if (!state) {
    return err('invalid_state', 'Walang active na laro na pwedeng i-save.');
  }

  const now = new Date().toISOString();
  const snapshot = cloneState(state);
  snapshot.meta.updatedAt = now;

  const summary = buildSaveSummary(snapshot, slot);
  summary.savedAt = now;

  const payload: SaveFile = {
    format: 'liptap-save',
    version: SAVE_VERSION,
    exportedAt: now,
    summary,
    state: snapshot,
  };

  writeStorage(slotKey(slot), JSON.stringify(payload));
  const index = readIndex();
  index[slot] = summary;
  writeIndex(index);

  return ok(summary);
}

export function loadFromSlot(slot: SaveSlotId): ActionResult<GameState> {
  const raw = readStorage(slotKey(slot));
  if (!raw) {
    return err('not_found', `Walang save data sa "${slot}".`);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    return err('invalid_input', 'Sira ang JSON sa save slot.');
  }

  if (isObject(parsed) && parsed.format === 'liptap-save' && 'state' in parsed) {
    return validateAndMigrateGameState(parsed.state);
  }

  return validateAndMigrateGameState(parsed);
}

export function deleteSaveSlot(slot: SaveSlotId): ActionResult {
  const raw = readStorage(slotKey(slot));
  const index = readIndex();
  if (!raw && !index[slot]) {
    return err('not_found', `Walang save data sa "${slot}".`);
  }
  removeStorage(slotKey(slot));
  delete index[slot];
  writeIndex(index);
  return okVoid();
}

export function listSaveSlots(): SaveSlotSummary[] {
  const index = readIndex();
  const slots: SaveSlotId[] = ['auto', 'slot-1', 'slot-2', 'slot-3'];
  const out: SaveSlotSummary[] = [];

  for (const slot of slots) {
    if (index[slot]) {
      out.push(index[slot]!);
      continue;
    }
    // Fallback if slot exists without index entry
    const raw = readStorage(slotKey(slot));
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as Partial<SaveFile>;
        if (parsed.summary) {
          out.push(parsed.summary);
        }
      } catch {
        // Ignore broken entry
      }
    }
  }

  return out;
}

export function exportSaveFile(state: GameState | null): SaveFile {
  if (!state) {
    throw new Error('Cannot export save: no active game state.');
  }
  const now = new Date().toISOString();
  const snapshot = cloneState(state);
  snapshot.meta.updatedAt = now;
  const summary = buildSaveSummary(snapshot, 'slot-1');
  summary.savedAt = now;

  return {
    format: 'liptap-save',
    version: SAVE_VERSION,
    exportedAt: now,
    summary,
    state: snapshot,
  };
}

export function importSaveFile(file: unknown): ActionResult<GameState> {
  let payload: unknown = file;
  if (typeof file === 'string') {
    try {
      payload = JSON.parse(file) as unknown;
    } catch {
      return err('invalid_input', 'Hindi valid JSON ang imported save file.');
    }
  }

  if (!isObject(payload)) {
    return err('invalid_input', 'Hindi wasto ang format ng save file.');
  }

  if (payload.format !== 'liptap-save') {
    return err('invalid_input', 'Hindi ito valid na LIPTAP save file ("liptap-save").');
  }

  if (typeof payload.version !== 'number' || payload.version > SAVE_VERSION || payload.version < 1) {
    return err('invalid_input', `Hindi suportado ang save file version (${String(payload.version)}).`);
  }

  return validateAndMigrateGameState(payload.state);
}

/** Test utility to clear in-memory/localStorage save slots cleanly if needed. */
export function clearAllSaves(): void {
  const slots: SaveSlotId[] = ['auto', 'slot-1', 'slot-2', 'slot-3'];
  for (const slot of slots) {
    removeStorage(slotKey(slot));
  }
  removeStorage(INDEX_KEY);
}

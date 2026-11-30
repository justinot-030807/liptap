import type { ActionResult } from '@/types/actions';
import {
  SAVE_VERSION,
  type GameState,
  type SaveFile,
  type SaveMigrations,
  type SaveSlotId,
  type SaveSlotSummary,
} from '@/types/game';
import { STATION_DEFS, STUDIO_TIERS } from '@/data';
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

function writeStorage(key: string, value: string): boolean {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      globalThis.localStorage.setItem(key, value);
      return true;
    }
  } catch {
    // Browser saves must survive a reload.
    if (typeof window !== 'undefined') return false;
  }
  memoryStorage.set(key, value);
  return true;
}

function removeStorage(key: string): boolean {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      globalThis.localStorage.removeItem(key);
      return true;
    }
  } catch {
    if (typeof window !== 'undefined') return false;
  }
  memoryStorage.delete(key);
  return true;
}

/** Migration table keyed by source save version. */
export const SAVE_MIGRATIONS: SaveMigrations = {};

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

  if (!Number.isInteger(version) || version < 1 || version > SAVE_VERSION) {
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

  if (!Array.isArray(current.rosterOrder) || !Array.isArray(current.staffCandidates)) {
    return err('invalid_input', 'Kulang ang rosterOrder sa save file.');
  }
  if (!Array.isArray(current.calendar) || !Array.isArray(current.notifications)) {
    return err('invalid_input', 'Kulang ang calendar o notifications sa save file.');
  }

  const clock = current.clock as Record<string, unknown>;
  const date = clock.date;
  if (
    !isObject(date) ||
    ![date.year, date.month, date.week].every(Number.isInteger) ||
    !Number.isInteger(clock.totalTicks) ||
    !Number.isInteger(clock.tick) ||
    ![0, 1, 2, 3].includes(clock.speed as number) ||
    typeof clock.paused !== 'boolean'
  ) {
    return err('invalid_input', 'Hindi wasto ang game clock sa save file.');
  }

  const finances = current.finances as Record<string, unknown>;
  if (typeof finances.cash !== 'number' || !Array.isArray(finances.ledger)) {
    return err('invalid_input', 'Hindi wasto ang finances sa save file.');
  }

  const studio = current.studio as Record<string, unknown>;
  if (
    typeof studio.labelName !== 'string' ||
    !STUDIO_TIERS.some((tier) => tier.tier === studio.tier) ||
    !Array.isArray(studio.stations) ||
    !studio.stations.every((station: unknown) =>
      isObject(station) &&
      typeof station.type === 'string' &&
      Object.hasOwn(STATION_DEFS, station.type) &&
      isObject(station.position) &&
      Number.isInteger(station.position.x) &&
      Number.isInteger(station.position.y)
    ) ||
    !Array.isArray(studio.staff)
  ) {
    return err('invalid_input', 'Hindi wasto ang studio data sa save file.');
  }

  const training = current.training as Record<string, unknown>;
  const battles = current.battles as Record<string, unknown>;
  const tournaments = current.tournaments as Record<string, unknown>;
  if (
    !Array.isArray(training.active) ||
    !Array.isArray(training.discoveredCombos) ||
    !Array.isArray(training.recentResults) ||
    !isObject(training.lastDrillByMc) ||
    !Array.isArray(battles.history) ||
    !isObject(battles.results) ||
    !isObject(tournaments.instances) ||
    !isObject(tournaments.registrations) ||
    !Array.isArray(tournaments.trophies)
  ) {
    return err('invalid_input', 'This save is missing training, battle, or tournament data.');
  }
  if (battles.live !== null) {
    const live = battles.live;
    if (!isObject(live) || !isObject(live.setup) || !isObject(live.setup.sides) ||
      !isObject(live.setup.sides.A) || !isObject(live.setup.sides.B) ||
      !Array.isArray(live.setup.sides.A.mcIds) || !Array.isArray(live.setup.sides.B.mcIds) ||
      !Array.isArray(live.setup.beatIds) || !Array.isArray(live.rounds) ||
      !Array.isArray(live.log) || !isObject(live.stamina)
    ) {
      return err('invalid_input', 'This save contains an incomplete live battle.');
    }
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

  if (!writeStorage(slotKey(slot), JSON.stringify(payload))) {
    return err('invalid_state', 'Could not save in this browser. Export your career as JSON to keep a copy.');
  }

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
  if (!raw) {
    return err('not_found', `Walang save data sa "${slot}".`);
  }
  if (!removeStorage(slotKey(slot))) {
    return err('invalid_state', 'Could not delete this save in your browser.');
  }
  return okVoid();
}

export function listSaveSlots(): SaveSlotSummary[] {
  const slots: SaveSlotId[] = ['auto', 'slot-1', 'slot-2', 'slot-3'];
  const out: SaveSlotSummary[] = [];

  for (const slot of slots) {
    const loaded = loadFromSlot(slot);
    if (!loaded.ok) continue;
    const state = loaded.value;
    out.push({ ...buildSaveSummary(state, slot), savedAt: state.meta.updatedAt });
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

  if (typeof payload.version !== 'number' || !Number.isInteger(payload.version) || payload.version > SAVE_VERSION || payload.version < 1) {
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

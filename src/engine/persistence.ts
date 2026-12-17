import type { ActionResult } from '@/types/actions';
import {
  CORE_STAT_KEYS,
  PERSONALITIES,
  SAVE_VERSION,
  type GameState,
  type SaveFile,
  type SaveMigrations,
  type SaveSlotId,
  type SaveSlotSummary,
} from '@/types/game';
import { MC_POOL_BY_ID, STATION_DEFS, STUDIO_TIERS } from '@/data';
import { DIFFICULTY_BALANCE } from '@/data/balance';
import { AWARD_CATEGORIES, YEAR_END_DATE } from '@/data/career';
import { MILESTONE_EVENTS } from '@/data/events';
import { syncAchievements } from './achievements';
import { archiveIsabuhayChampion, recordYearEndAwards, scheduleYearEndAwards } from './awards';
import { teamKey } from './battleSim';
import { createCareerProgress, isFastForwardUnlocked } from './clock';
import { getWeeklyEventDefinition } from './events';
import { personalityFor } from './personality';
import { refreshRankings } from './rankings';
import { cloneState, err, getWeekIndex, ok, okVoid } from './utils';
import { createWorldState } from './world';
import { AUTOSAVE_ROTATIONS_KEY, SAVE_SLOTS, slotKey } from './saveKeys';

const INDEX_KEY = 'liptap:saves:index:v1';
const AUTOSAVE_ROTATIONS = 3;
let lastWrittenAutosave: string | undefined;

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
export const SAVE_MIGRATIONS: SaveMigrations = {
  1: (raw) => {
    if (!isObject(raw) || !isObject(raw.mcs) || !isObject(raw.clock) || !isObject(raw.clock.date)) {
      return raw;
    }
    const { year, month, week } = raw.clock.date;
    if (typeof year !== 'number' || typeof month !== 'number' || typeof week !== 'number' ||
        typeof raw.rngSeed !== 'number' || ![year, month, week, raw.rngSeed].every(Number.isFinite)) {
      return raw;
    }
    const date = { year, month, week } as GameState['clock']['date'];
    const mcs = Object.fromEntries(Object.entries(raw.mcs).map(([id, mc]) => [
      id,
      isObject(mc) ? {
        ...mc,
        personality: personalityFor(id, typeof mc.age === 'number' ? mc.age : 0),
        rivalries: {},
      } : mc,
    ]));
    return { ...raw, version: 2, mcs, world: createWorldState(raw.rngSeed, getWeekIndex(date)) };
  },
  2: (raw) => {
    if (!isObject(raw) || !isObject(raw.battles) || !isObject(raw.battles.results)) return raw;

    const chemistry: GameState['battles']['chemistry'] = {};
    const results = Object.fromEntries(Object.entries(raw.battles.results).map(([id, result]) => {
      if (!isObject(result)) return [id, result];
      const setup = result.setup;
      if (isObject(setup) && setup.format === '2v2' && isObject(setup.sides)) {
        for (const side of [setup.sides.A, setup.sides.B]) {
          if (!isObject(side) || !Array.isArray(side.mcIds) || side.mcIds.length !== 2 ||
            !side.mcIds.every((mcId) => typeof mcId === 'string')) continue;
          const key = teamKey(side.mcIds);
          chemistry[key] = Math.min(100, (chemistry[key] ?? 0) + 8);
        }
      }
      const firstRound = Array.isArray(result.rounds) ? result.rounds[0] : undefined;
      let openingHype = 0;
      if (isObject(firstRound) && typeof firstRound.hypeAfter === 'number' && Array.isArray(firstRound.events)) {
        openingHype = firstRound.events.reduce((hype, event: unknown) =>
          isObject(event) && typeof event.hypeDelta === 'number' ? hype - event.hypeDelta : hype,
        firstRound.hypeAfter);
      }
      return [id, { ...result, replay: { openingHype } }];
    }));
    return { ...raw, version: 3, battles: { ...raw.battles, chemistry, results } };
  },
  3: (raw) => {
    if (!isObject(raw) || !isObject(raw.unlocks)) return raw;
    return { ...raw, version: 4, career: createCareerProgress('standard'), unlocks: { ...raw.unlocks, events: [] } };
  },
  4: (raw) => {
    if (!isObject(raw) || !isObject(raw.mcs) || !isObject(raw.clock)) return raw;
    const referenced = collectReferencedMcIds(raw);
    const mcs: Record<string, unknown> = {};
    for (const [id, mc] of Object.entries(raw.mcs)) {
      const removedFictional = id.startsWith('mc-') && !Object.hasOwn(MC_POOL_BY_ID, id);
      if (removedFictional && !referenced.has(id) && isUntouchedPoolMc(mc)) continue;
      mcs[id] = mc;
    }
    const clock = { ...raw.clock };
    if (
      typeof clock.speed === 'number' &&
      clock.speed > 1 &&
      isObject(raw.studio) &&
      typeof raw.studio.tier === 'number' &&
      isObject(raw.career) &&
      typeof raw.career.generation === 'number' &&
      isObject(raw.career.achievements) &&
      Array.isArray(raw.career.hallOfFame) &&
      raw.career.hallOfFame.every(isObject) &&
      isObject(raw.tournaments) &&
      Array.isArray(raw.tournaments.trophies) &&
      raw.tournaments.trophies.every(isObject) &&
      !isFastForwardUnlocked({
        studio: raw.studio as unknown as GameState['studio'],
        career: raw.career as unknown as GameState['career'],
        tournaments: raw.tournaments as unknown as GameState['tournaments'],
      })
    ) {
      clock.speed = 1;
    }
    return { ...raw, version: 5, mcs, clock };
  },
};

function addStringIds(target: Set<string>, values: unknown): void {
  if (!Array.isArray(values)) return;
  for (const value of values) {
    if (typeof value === 'string') target.add(value);
  }
}

function addSetupMcIds(target: Set<string>, setup: unknown): void {
  if (!isObject(setup) || !isObject(setup.sides)) return;
  for (const side of [setup.sides.A, setup.sides.B]) {
    if (isObject(side)) addStringIds(target, side.mcIds);
  }
}

function collectReferencedMcIds(raw: Record<string, unknown>): Set<string> {
  const referenced = new Set<string>();
  addStringIds(referenced, raw.rosterOrder);
  if (isObject(raw.career) && typeof raw.career.legacyMcId === 'string') {
    referenced.add(raw.career.legacyMcId);
  }
  if (isObject(raw.battles)) {
    if (isObject(raw.battles.live)) addSetupMcIds(referenced, raw.battles.live.setup);
    if (isObject(raw.battles.results)) {
      for (const result of Object.values(raw.battles.results)) {
        if (isObject(result)) addSetupMcIds(referenced, result.setup);
      }
      if (Array.isArray(raw.battles.history)) {
        for (const id of raw.battles.history) {
          if (typeof id !== 'string') continue;
          const result = raw.battles.results[id];
          if (isObject(result)) addSetupMcIds(referenced, result.setup);
        }
      }
    }
  }
  if (isObject(raw.tournaments)) {
    if (isObject(raw.tournaments.instances)) {
      for (const inst of Object.values(raw.tournaments.instances)) {
        if (!isObject(inst) || !Array.isArray(inst.entrants)) continue;
        for (const entrant of inst.entrants) {
          if (isObject(entrant)) addStringIds(referenced, entrant.mcIds);
        }
      }
    }
    if (Array.isArray(raw.tournaments.trophies)) {
      for (const trophy of raw.tournaments.trophies) {
        if (isObject(trophy)) addStringIds(referenced, trophy.mcIds);
      }
    }
  }
  if (isObject(raw.training) && Array.isArray(raw.training.active)) {
    for (const session of raw.training.active) {
      if (isObject(session) && typeof session.mcId === 'string') referenced.add(session.mcId);
    }
  }
  if (isObject(raw.world) && isObject(raw.world.pendingEvent)) {
    const { mcId, rivalId } = raw.world.pendingEvent;
    if (typeof mcId === 'string') referenced.add(mcId);
    if (typeof rivalId === 'string') referenced.add(rivalId);
  }
  if (isObject(raw.mcs)) {
    for (const [id, mc] of Object.entries(raw.mcs)) {
      if (!isObject(mc) || !isObject(mc.rivalries)) continue;
      const rivals = Object.keys(mc.rivalries);
      if (rivals.length > 0) {
        referenced.add(id);
        for (const rivalId of rivals) referenced.add(rivalId);
      }
    }
  }
  return referenced;
}

function isUntouchedPoolMc(mc: unknown): boolean {
  if (!isObject(mc)) return false;
  if (mc.status === 'signed' || mc.contract !== null) return false;
  if (typeof mc.xp === 'number' && mc.xp > 0) return false;
  if (isObject(mc.equippedGear) && Object.keys(mc.equippedGear).length > 0) return false;
  if (isObject(mc.rivalries) && Object.keys(mc.rivalries).length > 0) return false;
  if (isObject(mc.record)) {
    const { wins, losses, draws, championships, battlesPlayed, totalViews } = mc.record;
    if ([wins, losses, draws, championships, battlesPlayed, totalViews].some((n) => typeof n === 'number' && n > 0)) {
      return false;
    }
  }
  return true;
}

export function buildSaveSummary(state: GameState, slotId: SaveSlotId): SaveSlotSummary {
  return {
    slotId,
    version: state.version,
    savedAt: state.meta.updatedAt,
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
  const migrated = version < SAVE_VERSION;

  while (version < SAVE_VERSION) {
    const migrate = SAVE_MIGRATIONS[version];
    if (!migrate) {
      return err('invalid_input', `Walang migration mula sa version ${version}.`);
    }
    current = migrate(current);
    version += 1;
  }

  if (!isObject(current) || current.version !== SAVE_VERSION) {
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
    'world',
    'career',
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

  if (!isObject(current.mcs) || !Object.values(current.mcs).every(isWorldMc)) {
    return err('invalid_input', 'Hindi wasto ang MC data sa save file.');
  }

  const world = current.world;
  if (!isObject(world) || !Number.isInteger(world.nextEventWeek) ||
      !Array.isArray(world.recentEventIds) || !world.recentEventIds.every((id) => typeof id === 'string') ||
      !isObject(world.rankings) || !Number.isInteger(world.rankings.week) ||
      !Array.isArray(world.rankings.entries) || !world.rankings.entries.every(isRankingEntry) ||
      !isPendingEvent(world.pendingEvent)) {
    return err('invalid_input', 'Hindi wasto ang weekly world data sa save file.');
  }

  const clock = current.clock as Record<string, unknown>;
  const date = clock.date;
  if (
    !isGameDate(date) ||
    !Number.isInteger(clock.totalTicks) ||
    !Number.isInteger(clock.tick) ||
    ![0, 1, 2, 3].includes(clock.speed as number) ||
    typeof clock.paused !== 'boolean'
  ) {
    return err('invalid_input', 'Hindi wasto ang game clock sa save file.');
  }

  if (!isCareerProgress(current.career) || !isObject(current.unlocks) ||
    !Array.isArray(current.unlocks.events) || !current.unlocks.events.every((id) => typeof id === 'string')) {
    return err('invalid_input', 'This save contains invalid career progress.');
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
    !isObject(battles.chemistry) ||
    !Object.values(battles.chemistry).every((value) => typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 100) ||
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

  const state = cloneState(current as unknown as GameState);
  if (migrated) {
    try {
      restoreCareerProgress(state);
      refreshRankings(state);
    } catch {
      return err('invalid_input', 'Could not restore career progress from this save.');
    }
  }
  if (state.clock.speed > 1 && !isFastForwardUnlocked(state)) {
    state.clock.speed = 1;
  }
  return ok(state);
}

function isGameDate(date: unknown): date is GameState['clock']['date'] {
  return isObject(date) && isNatural(date.year) && date.year > 0 &&
    isNatural(date.month) && date.month >= 1 && date.month <= 12 &&
    isNatural(date.week) && date.week >= 1 && date.week <= 4;
}

function isNatural(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function isCareerProgress(value: unknown): value is GameState['career'] {
  if (!isObject(value) || typeof value.difficulty !== 'string' || !Object.hasOwn(DIFFICULTY_BALANCE, value.difficulty) ||
    !isNatural(value.generation) || !isNatural(value.lastAwardsYear) ||
    (value.pendingAwardsYear !== null && value.pendingAwardsYear !== value.lastAwardsYear) ||
    (value.legacyMcId !== null && typeof value.legacyMcId !== 'string') || !isObject(value.achievements) ||
    !Array.isArray(value.hallOfFame) || !Array.isArray(value.pendingUnlocks)) return false;

  return Object.values(value.achievements).every((entry) =>
    isObject(entry) && isNatural(entry.generation) && isGameDate(entry.date)) &&
    value.hallOfFame.every((entry: unknown) =>
      isObject(entry) && typeof entry.id === 'string' && typeof entry.citation === 'string' &&
      (entry.kind === 'isabuhay' || AWARD_CATEGORIES.some((category) => category === entry.kind)) &&
      isNatural(entry.generation) && isNatural(entry.year) && entry.year > 0 && isNatural(entry.prize) &&
      Array.isArray(entry.honorees) && entry.honorees.every((mc: unknown) =>
        isObject(mc) && typeof mc.name === 'string' && isObject(mc.appearance))) &&
    value.pendingUnlocks.every((entry: unknown) =>
      isObject(entry) && typeof entry.id === 'string' &&
      ['venue', 'tournament', 'station', 'gear', 'tier', 'event'].some((kind) => kind === entry.kind));
}

function restoreCareerProgress(state: GameState): void {
  const { date } = state.clock;
  const atCeremony = getWeekIndex(date) >= getWeekIndex({ year: date.year, ...YEAR_END_DATE });
  const lastClosedYear = atCeremony ? date.year : date.year - 1;
  const yearsWithBattles = [...new Set(Object.values(state.battles.results).map((battle) => battle.setup.date.year))];
  for (const year of yearsWithBattles.filter((year) => year <= lastClosedYear).sort((a, b) => a - b)) {
    recordYearEndAwards(state, year);
  }
  state.career.lastAwardsYear = lastClosedYear;
  for (const trophy of state.tournaments.trophies) archiveIsabuhayChampion(state, trophy);
  scheduleYearEndAwards(state);
  state.unlocks.events = MILESTONE_EVENTS.filter(({ unlock }) => unlock &&
    state.studio.tier >= unlock.tier && state.studio.labelFame >= unlock.fame).map(({ id }) => id);
  syncAchievements(state);
}

function isWorldMc(mc: unknown): boolean {
  if (!isObject(mc) || typeof mc.id !== 'string' || !isObject(mc.rivalries) ||
      !PERSONALITIES.some((personality) => personality === mc.personality)) return false;
  const { stats, record, hidden } = mc;
  return isObject(stats) && CORE_STAT_KEYS.every((stat) => Number.isFinite(stats[stat])) &&
    isObject(record) && [record.wins, record.losses, record.championships].every(Number.isFinite) &&
    (record.draws === undefined || (typeof record.draws === 'number' && Number.isFinite(record.draws) && record.draws >= 0)) &&
    isObject(hidden) && typeof hidden.clout === 'number' && Number.isFinite(hidden.clout) && hidden.clout >= 0 &&
    Object.values(mc.rivalries).every((rivalry) =>
      isObject(rivalry) && typeof rivalry.heat === 'number' && Number.isInteger(rivalry.heat) &&
      rivalry.heat >= 0 && rivalry.heat <= 100 &&
      (rivalry.lastResultId === undefined || typeof rivalry.lastResultId === 'string') &&
      (rivalry.calledOut === undefined || typeof rivalry.calledOut === 'boolean'),
    );
}

function isRankingEntry(entry: unknown): boolean {
  return isObject(entry) && typeof entry.mcId === 'string' && Number.isFinite(entry.rating) &&
    Number.isInteger(entry.rank) && (entry.previousRank === undefined || Number.isInteger(entry.previousRank));
}

function isPendingEvent(event: unknown): boolean {
  return event === null || (isObject(event) && typeof event.id === 'string' &&
    Number.isInteger(event.week) && typeof event.definitionId === 'string' &&
    getWeeklyEventDefinition(event.definitionId) !== undefined &&
    (event.mcId === undefined || typeof event.mcId === 'string') &&
    (event.rivalId === undefined || typeof event.rivalId === 'string'));
}

export function saveToSlot(state: GameState | null, slot: SaveSlotId): ActionResult<SaveSlotSummary> {
  if (!state) {
    return err('invalid_state', 'Walang active na laro na pwedeng i-save.');
  }

  const now = new Date().toISOString();
  const snapshot = { ...state, meta: { ...state.meta, updatedAt: now } };

  const summary = buildSaveSummary(snapshot, slot);
  summary.savedAt = now;

  const payload: SaveFile = {
    format: 'liptap-save',
    version: SAVE_VERSION,
    exportedAt: now,
    summary,
    state: snapshot,
  };

  const key = slotKey(slot);
  const previous = slot === 'auto' ? readStorage(key) : null;
  if (previous !== null && (previous === lastWrittenAutosave || loadStoredSave(previous).ok)) {
    const rotations = readAutosaveRotations().filter((backup) => backup !== previous);
    rotations.unshift(previous);
    if (!writeStorage(AUTOSAVE_ROTATIONS_KEY, JSON.stringify(rotations.slice(0, AUTOSAVE_ROTATIONS)))) {
      return err('invalid_state', 'Could not keep the autosave backups. Export a .liptap file to keep this career.');
    }
  }
  const serialized = JSON.stringify(payload);
  if (!writeStorage(key, serialized)) {
    return err('invalid_state', 'Could not save in this browser. Export a .liptap file to keep this career.');
  }
  if (slot === 'auto') lastWrittenAutosave = serialized;

  return ok(summary);
}

function readAutosaveRotations(): string[] {
  try {
    const parsed: unknown = JSON.parse(readStorage(AUTOSAVE_ROTATIONS_KEY) ?? '[]');
    return Array.isArray(parsed)
      ? parsed.slice(0, AUTOSAVE_ROTATIONS).filter((backup): backup is string => typeof backup === 'string')
      : [];
  } catch {
    return [];
  }
}

function loadStoredSave(raw: string): ActionResult<GameState> {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (isObject(parsed) && parsed.format === 'liptap-save') return importSaveFile(parsed);
    return validateAndMigrateGameState(parsed);
  } catch {
    return err('invalid_input', 'Sira ang data sa save slot.');
  }
}

function readSaveSlot(slot: SaveSlotId): ActionResult<{ state: GameState; recovered: boolean }> {
  const raw = readStorage(slotKey(slot));
  const primary = raw === null
    ? err('not_found', `Walang save data sa "${slot}".`)
    : loadStoredSave(raw);
  if (primary.ok) return ok({ state: primary.value, recovered: false });
  if (slot === 'auto') {
    for (const backup of readAutosaveRotations()) {
      const loaded = loadStoredSave(backup);
      if (loaded.ok) return ok({ state: loaded.value, recovered: true });
    }
  }
  return primary;
}

export function loadFromSlot(slot: SaveSlotId): ActionResult<GameState> {
  const loaded = readSaveSlot(slot);
  if (!loaded.ok) return loaded;
  const { state, recovered } = loaded.value;
  if (recovered) saveToSlot(state, slot);
  return ok(state);
}

export function deleteSaveSlot(slot: SaveSlotId): ActionResult {
  const raw = readStorage(slotKey(slot));
  const hasRotations = slot === 'auto' && readStorage(AUTOSAVE_ROTATIONS_KEY) !== null;
  if (raw === null && !hasRotations) {
    return err('not_found', `Walang save data sa "${slot}".`);
  }
  if ((hasRotations && !removeStorage(AUTOSAVE_ROTATIONS_KEY)) || !removeStorage(slotKey(slot))) {
    return err('invalid_state', 'Could not delete this save in your browser.');
  }
  return okVoid();
}

export function inspectSaveSlots() {
  const saves: SaveSlotSummary[] = [];
  const broken = new Set<SaveSlotId>();
  for (const slot of SAVE_SLOTS) {
    const loaded = readSaveSlot(slot);
    if (!loaded.ok) {
      if (loaded.code !== 'not_found') broken.add(slot);
      continue;
    }
    const { state, recovered } = loaded.value;
    const summary = buildSaveSummary(state, slot);
    saves.push(recovered ? { ...summary, recovered } : summary);
  }
  return { saves, bySlot: new Map(saves.map((save) => [save.slotId, save])), broken };
}

export function listSaveSlots(): SaveSlotSummary[] {
  return inspectSaveSlots().saves;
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

  try {
    return validateAndMigrateGameState(payload.state);
  } catch {
    return err('invalid_input', 'The save contains damaged career data.');
  }
}

/** Test utility to clear in-memory/localStorage save slots cleanly if needed. */
export function clearAllSaves(): void {
  lastWrittenAutosave = undefined;
  for (const slot of SAVE_SLOTS) {
    removeStorage(slotKey(slot));
  }
  removeStorage(INDEX_KEY);
  removeStorage(AUTOSAVE_ROTATIONS_KEY);
}

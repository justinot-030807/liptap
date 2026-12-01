/**
 * LIPTAP — ENGINE ⇄ UI CONTRACT
 * ---------------------------------------------------------------------------
 * Owner: architect. Implemented by `sim-engine` in `src/engine/store.ts`
 * (a zustand store `useGame`) and consumed by every UI worker.
 *
 * UI workers: build against these signatures NOW, even before the engine
 * lands. Read state with selectors (`useGame(s => s.state.finances.cash)`),
 * call actions (`useGame.getState().actions.startTraining(...)`).
 *
 * Every action is synchronous, pure-on-a-draft and returns an ActionResult so
 * UI can show a toast ("Kulang ang pera!") without try/catch.
 */
import type {
  BattleFormat,
  BattlePrepChoice,
  BattleResult,
  BattleSetup,
  BattleTactic,
  BattleTimingInput,
  ContentUnlock,
  GameSpeed,
  GameState,
  GearSlot,
  ID,
  NewGameOptions,
  SaveFile,
  SaveSlotId,
  SaveSlotSummary,
  Settings,
  StaffRole,
  StationType,
  GridPoint,
  TrainingResult,
} from './game';

export type ActionErrorCode =
  | 'insufficient_funds'
  | 'insufficient_energy'
  | 'not_found'
  | 'busy'
  | 'locked'
  | 'limit_reached'
  | 'invalid_state'
  | 'invalid_input';

export type ActionResult<T = void> =
  | { ok: true; value: T }
  | { ok: false; code: ActionErrorCode; message: string };

/** Events the engine emits for juicy UI/audio feedback (popups, SFX). */
export type GameFeedEvent =
  | { type: 'training_done'; result: TrainingResult }
  | { type: 'combo'; mcId: ID; comboId: ID }
  | { type: 'level_up'; mcId: ID; level: number }
  | { type: 'week_passed'; weekIndex: number }
  | { type: 'month_passed'; month: number; year: number }
  | { type: 'video_viral'; videoId: ID; views: number }
  | { type: 'battle_finished'; result: BattleResult }
  | { type: 'trophy'; trophyId: ID }
  | { type: 'unlock'; what: ContentUnlock['kind']; id: ID }
  | { type: 'achievement'; id: ID }
  | { type: 'cash'; delta: number; reason: string };

export interface GameActions {
  /* ---- lifecycle / clock ---- */
  newGame(opts: NewGameOptions): ActionResult;
  startNewGamePlus(legacyMcId: ID): ActionResult;
  dismissYearEndAwards(): ActionResult;
  acknowledgeUnlocks(): ActionResult;
  /** Advance the simulation by N ticks (the UI's rAF/interval loop calls this). */
  tick(ticks?: number): void;
  setSpeed(speed: GameSpeed): void;
  togglePause(): void;

  /* ---- roster ---- */
  signMc(templateOrMcId: ID): ActionResult<ID>;
  releaseMc(mcId: ID): ActionResult;
  restMc(mcId: ID): ActionResult;
  equipGear(mcId: ID, ownedGearId: ID): ActionResult;
  unequipGear(mcId: ID, slot: GearSlot): ActionResult;
  buyGear(gearDefId: ID): ActionResult<ID>;

  /* ---- studio ---- */
  buildStation(type: StationType, position: GridPoint): ActionResult<ID>;
  upgradeStation(stationId: ID): ActionResult;
  moveStation(stationId: ID, position: GridPoint): ActionResult;
  sellStation(stationId: ID): ActionResult;
  upgradeStudioTier(): ActionResult;
  hireStaff(candidateIndex: number): ActionResult<ID>;
  fireStaff(staffId: ID): ActionResult;

  /* ---- training ---- */
  startTraining(mcId: ID, drillId: ID, stationId: ID): ActionResult<ID>;
  cancelTraining(sessionId: ID): ActionResult;

  /* ---- battles ---- */
  /** Create a showcase battle vs an opponent at a venue (not part of a tournament). */
  scheduleShowcase(sideA: ID[], sideB: ID[], venueId: ID, format: BattleFormat): ActionResult<BattleSetup>;
  /** Begin the live battle state machine for a setup (showcase or tournament match). */
  startBattle(setup: BattleSetup, prepare?: boolean): ActionResult;
  spendBattlePrep(choice: BattlePrepChoice): ActionResult;
  enterBattle(): ActionResult;
  chooseTactic(tactic: BattleTactic): ActionResult;
  submitBattleTiming(input: BattleTimingInput): ActionResult;
  /** Reveal next playback event(s); UI calls this in time with the beat. */
  advancePlayback(events?: number): void;
  /** Skip to the end of the current round / battle. */
  skipRound(): void;
  /** Finalise judges/verdict, apply rewards, create the video, return result. */
  finishBattle(): ActionResult<BattleResult>;
  /** Non-interactive full simulation (AI vs AI, or auto-battle). */
  simulateBattle(setup: BattleSetup): BattleResult;

  /* ---- tournaments ---- */
  registerTournament(defId: ID, mcIds: ID[]): ActionResult<ID>;
  withdrawTournament(instanceId: ID): ActionResult;
  /** Prepare the BattleSetup for the player's next ready match. */
  nextTournamentMatch(instanceId: ID): ActionResult<BattleSetup>;

  /* ---- notifications / settings ---- */
  markNotificationRead(id: ID): void;
  clearNotifications(): void;
  updateSettings(patch: Partial<Settings>): void;

  /* ---- persistence ---- */
  save(slot: SaveSlotId): ActionResult<SaveSlotSummary>;
  load(slot: SaveSlotId): ActionResult;
  deleteSave(slot: SaveSlotId): ActionResult;
  listSaves(): SaveSlotSummary[];
  exportSave(): SaveFile;
  importSave(file: unknown): ActionResult;
}

/** Shape of the zustand store exported by `src/engine/store.ts` as `useGame`. */
export interface GameStore {
  /** null until a game is started or loaded (title screen). */
  state: GameState | null;
  actions: GameActions;
  /** Rolling buffer of feed events for UI popups/SFX; UI drains it. */
  feed: GameFeedEvent[];
  drainFeed(): GameFeedEvent[];
}

/** Hiring helper type re-export for UI convenience. */
export type { StaffRole };

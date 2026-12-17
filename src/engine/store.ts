import { create } from 'zustand';
import type { ActionResult, GameActions, GameFeedEvent, GameStore } from '@/types/actions';
import type { GameState } from '@/types/game';
import { cancelAutosave, queueAutosave } from './autosave';
import { syncAchievements } from './achievements';
import {
  advancePlayback,
  chooseTactic,
  enterBattle,
  finishBattle,
  scheduleShowcase,
  simulateBattle,
  skipRound,
  spendBattlePrep,
  startBattle,
  startGrudgeMatch,
  submitBattleTiming,
} from './battle';
import {
  advanceSimulationTicks,
  canAdvanceClock,
  cloneForClockTicks,
  createNewGamePlusState,
  createNewGameState,
  isFastForwardUnlocked,
  setClockSpeed,
  toggleClockPause,
} from './clock';
import { renewContract, type RenewalChoice } from './contracts';
import { resolveWeeklyEvent, type EventOutcome } from './events';
import {
  deleteSaveSlot,
  exportSaveFile,
  importSaveFile,
  listSaveSlots,
  loadFromSlot,
  saveToSlot,
} from './persistence';
import {
  buyGear,
  equipGear,
  releaseMc,
  restMc,
  signMc,
  unequipGear,
} from './roster';
import {
  buildStation,
  fireStaff,
  hireStaff,
  moveStation,
  sellStation,
  upgradeStation,
  upgradeStudioTier,
} from './studio';
import {
  nextTournamentMatch,
  registerTournament,
  withdrawTournament,
} from './tournament';
import { cancelTraining, startTraining } from './training';
import { cloneState, err, okVoid } from './utils';

const MAX_FEED_BUFFER = 100;

type WorldActions = {
  resolveWeeklyEvent(eventId: string, choiceIndex: number): ActionResult<EventOutcome>;
  renewContract(mcId: string, choice: RenewalChoice): ActionResult;
  startGrudgeMatch(mcId: string, rivalId: string, venueId: string): ActionResult;
};

export const useGame = create<GameStore & { actions: GameActions & WorldActions }>()((set, get) => {
  function runWithDraft<T>(
    fn: (draft: GameState, feed: GameFeedEvent[]) => ActionResult<T>,
    updateAchievements = false,
  ): ActionResult<T> {
    const current = get().state;
    if (!current) {
      return err('invalid_state', 'Walang active na laro. Mag-start muna ng New Game o Load.');
    }
    const draft = cloneState(current);
    const feed: GameFeedEvent[] = [];
    const result = fn(draft, feed);
    if (result.ok) {
      if (updateAchievements) syncAchievements(draft, feed);
      queueAutosave(draft);
      set((s) => {
        const combined = [...s.feed, ...feed];
        return {
          state: draft,
          feed:
            combined.length > MAX_FEED_BUFFER
              ? combined.slice(combined.length - MAX_FEED_BUFFER)
              : combined,
        };
      });
    }
    return result;
  }

  function mutateDraft(
    fn: (draft: GameState, feed: GameFeedEvent[]) => void,
    clockTicks?: number,
  ): void {
    const current = get().state;
    if (!current) return;
    if (clockTicks !== undefined && (!canAdvanceClock(current) || clockTicks < 1)) return;
    const draft = clockTicks === undefined ? cloneState(current) : cloneForClockTicks(current, clockTicks);
    const feed: GameFeedEvent[] = [];
    fn(draft, feed);
    const checkpoint = clockTicks === undefined || feed.some((event) => (
      event.type === 'week_passed' ? event.weekIndex % Math.max(1, draft.settings.autosaveEveryWeeks) === 0
        : event.type === 'training_done' || event.type === 'achievement' || event.type === 'unlock'
    ));
    const ceremonyOpened = draft.career.pendingAwardsYear !== null
      && current.career.pendingAwardsYear === null;
    queueAutosave(draft, ceremonyOpened ? 'immediate' : checkpoint ? 'throttled' : 'flush-only');
    set((s) => {
      const combined = [...s.feed, ...feed];
      return {
        state: draft,
        feed:
          combined.length > MAX_FEED_BUFFER
            ? combined.slice(combined.length - MAX_FEED_BUFFER)
            : combined,
      };
    });
  }

  return {
    state: null,
    feed: [],

    drainFeed: () => {
      const current = get().feed;
      if (current.length > 0) {
        set({ feed: [] });
      }
      return current;
    },

    actions: {
      /* ---- lifecycle / clock ---- */
      newGame: (opts) => {
        const res = createNewGameState(opts);
        if (!res.ok) return res;
        queueAutosave(res.value, 'immediate');
        set({ state: res.value, feed: [] });
        return okVoid();
      },

      startNewGamePlus: (legacyMcId) => {
        const previous = get().state;
        if (!previous) return err('invalid_state', 'Start or load a career first.');
        const feed: GameFeedEvent[] = [];
        const result = createNewGamePlusState(previous, legacyMcId, feed);
        if (!result.ok) return result;
        if (result.value.settings.autosave) {
          const saved = saveToSlot(result.value, 'auto');
          if (!saved.ok) return saved;
        }
        cancelAutosave();
        set({ state: result.value, feed });
        return okVoid();
      },

      dismissYearEndAwards: () => runWithDraft((draft) => {
        draft.career.pendingAwardsYear = null;
        return okVoid();
      }),

      acknowledgeUnlocks: () => runWithDraft((draft) => {
        draft.career.pendingUnlocks = [];
        return okVoid();
      }),

      tick: (ticks = 1) => {
        const steps = Number.isFinite(ticks) ? Math.floor(ticks) : 0;
        mutateDraft((draft, feed) => {
          advanceSimulationTicks(draft, steps, feed);
        }, steps);
      },

      setSpeed: (speed) => {
        const current = get().state;
        if (!current) return;
        if ((speed === 2 || speed === 3) && !isFastForwardUnlocked(current)) return;
        mutateDraft((draft) => {
          setClockSpeed(draft, speed);
        });
      },

      togglePause: () => {
        mutateDraft((draft) => {
          toggleClockPause(draft);
        });
      },

      /* ---- roster ---- */
      signMc: (templateOrMcId) =>
        runWithDraft((draft) => signMc(draft, templateOrMcId), true),

      releaseMc: (mcId) => runWithDraft((draft) => releaseMc(draft, mcId)),

      restMc: (mcId) => runWithDraft((draft) => restMc(draft, mcId)),

      renewContract: (mcId, choice) =>
        runWithDraft((draft) => renewContract(draft, mcId, choice)),

      equipGear: (mcId, ownedGearId) =>
        runWithDraft((draft) => equipGear(draft, mcId, ownedGearId), true),

      unequipGear: (mcId, slot) =>
        runWithDraft((draft) => unequipGear(draft, mcId, slot)),

      buyGear: (gearDefId) =>
        runWithDraft((draft) => buyGear(draft, gearDefId)),

      /* ---- studio ---- */
      buildStation: (type, position) =>
        runWithDraft((draft) => buildStation(draft, type, position), true),

      upgradeStation: (stationId) =>
        runWithDraft((draft) => upgradeStation(draft, stationId), true),

      moveStation: (stationId, position) =>
        runWithDraft((draft) => moveStation(draft, stationId, position)),

      sellStation: (stationId) =>
        runWithDraft((draft) => sellStation(draft, stationId)),

      upgradeStudioTier: () =>
        runWithDraft((draft, feed) => upgradeStudioTier(draft, feed), true),

      hireStaff: (candidateIndex) =>
        runWithDraft((draft) => hireStaff(draft, candidateIndex), true),

      fireStaff: (staffId) =>
        runWithDraft((draft) => fireStaff(draft, staffId)),

      /* ---- training ---- */
      startTraining: (mcId, drillId, stationId) =>
        runWithDraft((draft) => startTraining(draft, mcId, drillId, stationId)),

      cancelTraining: (sessionId) =>
        runWithDraft((draft) => cancelTraining(draft, sessionId)),

      /* ---- battles ---- */
      scheduleShowcase: (sideA, sideB, venueId, format) =>
        runWithDraft((draft) =>
          scheduleShowcase(draft, sideA, sideB, venueId, format),
        ),

      startBattle: (setup, prepare) =>
        runWithDraft((draft) => startBattle(draft, setup, prepare)),

      startGrudgeMatch: (mcId, rivalId, venueId) =>
        runWithDraft((draft) => startGrudgeMatch(draft, mcId, rivalId, venueId, true)),

      spendBattlePrep: (choice) =>
        runWithDraft((draft, feed) => spendBattlePrep(draft, choice, feed)),

      enterBattle: () =>
        runWithDraft(enterBattle),

      chooseTactic: (tactic) =>
        runWithDraft((draft) => chooseTactic(draft, tactic)),

      submitBattleTiming: (input) =>
        runWithDraft((draft) => submitBattleTiming(draft, input)),

      advancePlayback: (events = 1) => {
        mutateDraft((draft) => {
          advancePlayback(draft, events);
        });
      },

      skipRound: () => {
        mutateDraft((draft) => {
          skipRound(draft);
        });
      },

      finishBattle: () =>
        runWithDraft((draft, feed) => finishBattle(draft, feed)),

      simulateBattle: (setup) => simulateBattle(get().state, setup),

      /* ---- tournaments ---- */
      registerTournament: (defId, mcIds) =>
        runWithDraft((draft) => registerTournament(draft, defId, mcIds)),

      withdrawTournament: (instanceId) =>
        runWithDraft((draft) => withdrawTournament(draft, instanceId)),

      nextTournamentMatch: (instanceId) =>
        runWithDraft((draft) => nextTournamentMatch(draft, instanceId)),

      /* ---- notifications / settings ---- */
      resolveWeeklyEvent: (eventId, choiceIndex) =>
        runWithDraft((draft, feed) => resolveWeeklyEvent(draft, eventId, choiceIndex, feed), true),

      markNotificationRead: (id) => {
        mutateDraft((draft) => {
          const notif = draft.notifications.find((n) => n.id === id);
          if (notif) notif.read = true;
        });
      },

      clearNotifications: () => {
        mutateDraft((draft) => {
          draft.notifications = [];
        });
      },

      updateSettings: (patch) => {
        mutateDraft((draft) => {
          draft.settings = { ...draft.settings, ...patch };
        });
      },

      /* ---- persistence ---- */
      save: (slot) => {
        const result = saveToSlot(get().state, slot);
        if (result.ok && slot === 'auto') cancelAutosave();
        return result;
      },

      load: (slot) => {
        const res = loadFromSlot(slot);
        if (!res.ok) return res;
        cancelAutosave();
        set({ state: res.value, feed: [] });
        return okVoid();
      },

      deleteSave: (slot) => {
        const result = deleteSaveSlot(slot);
        if (result.ok && slot === 'auto') cancelAutosave();
        return result;
      },

      listSaves: () => listSaveSlots(),

      exportSave: () => exportSaveFile(get().state),

      importSave: (file) => {
        const res = importSaveFile(file);
        if (!res.ok) return res;
        queueAutosave(res.value, 'immediate');
        set({ state: res.value, feed: [] });
        return okVoid();
      },
    },
  };
});

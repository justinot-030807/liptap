import { createRng, hashSeed } from '@/lib/rng';
import type { WorldState } from '@/types/game';

export function eventRng(seed: number, week: number) {
  return createRng(hashSeed(`weekly-event:${seed}:${week}`));
}

export function nextEventWeek(seed: number, week: number): number {
  return week + eventRng(seed, week).int(2, 3);
}

export function createWorldState(seed: number, week: number): WorldState {
  return {
    nextEventWeek: nextEventWeek(seed, week),
    pendingEvent: null,
    recentEventIds: [],
    rankings: { week, entries: [] },
  };
}

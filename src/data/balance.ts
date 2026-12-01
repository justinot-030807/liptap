import type { NewGameOptions, StudioTierLevel } from '@/types/game';

interface DifficultyBalance {
  cash: number;
  fame: number;
  upkeepMultiplier: number;
  opponentMultiplier: number;
  fameMultiplier: number;
}

export const DIFFICULTY_BALANCE: Record<NewGameOptions['difficulty'], DifficultyBalance> = {
  chill: { cash: 20000, fame: 15, upkeepMultiplier: 0.75, opponentMultiplier: 0.91, fameMultiplier: 1.08 },
  standard: { cash: 12000, fame: 5, upkeepMultiplier: 1, opponentMultiplier: 1, fameMultiplier: 1 },
  hardcore: { cash: 4500, fame: 0, upkeepMultiplier: 1.45, opponentMultiplier: 1.17, fameMultiplier: 0.90 },
};

export const STUDIO_WEEKLY_UPKEEP: Record<StudioTierLevel, number> = {
  1: 250,
  2: 700,
  3: 1600,
  4: 3500,
  5: 7500,
};

export const SHOWCASE_TICKET_SHARE = 0.06;
export const SHOWCASE_TICKET_PURSE_CAP = 1.35;
export const ISABUHAY_ID = 'tourney-isabuhay';
export const ISABUHAY_OPPONENT_MULTIPLIER = 1.16;
export const LEGACY_RIVAL_BONUS = 0.20;

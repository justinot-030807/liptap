import { createRng, hashSeed } from '@/lib/rng';
import { PERSONALITIES, type Mood, type Personality, type StationType } from '@/types/game';

export function personalityFor(id: string, age: number): Personality {
  if (age >= 32) return 'veteran';
  return createRng(hashSeed(`personality:${id}`)).pick(PERSONALITIES);
}

export const MOOD_IMPACT: Record<Mood, { training: number; choke: number }> = {
  fired_up: { training: 1.1, choke: -4 },
  confident: { training: 1.05, choke: -2 },
  steady: { training: 1, choke: 0 },
  tired: { training: 0.9, choke: 4 },
  tilted: { training: 0.85, choke: 7 },
  slump: { training: 0.8, choke: 9 },
};

export function isUnhappy(mood: Mood): boolean {
  return mood === 'tilted' || mood === 'slump';
}

const PRACTICE_PREFERENCES: Record<Personality, readonly StationType[]> = {
  humble: ['writing_desk'],
  cocky: ['cypher_corner'],
  moody: ['vocal_booth'],
  hustler: ['beat_station', 'video_lab'],
  veteran: ['heavy_bag', 'writing_desk'],
};

export function personalityTrainingBonus(personality: Personality, station: StationType): number {
  return PRACTICE_PREFERENCES[personality].includes(station) ? 1.12 : 1;
}

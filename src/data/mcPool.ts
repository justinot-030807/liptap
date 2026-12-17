import type { MCTemplate } from '@/types/game';
import { FLIPTOP_PLAYABLE_TEMPLATES } from './fliptopRoster';
import { STARTER_MCS } from './starterMcs';

/**
 * Playable MC pool:
 * - First 4 `STARTER_MCS` are the original fictional New Game starters (level 1, free agent).
 * - Remaining entries are verified real FlipTop Battle League emcees (excluding the 3 `In Memoriam`
 *   battlers, who remain honored in `FLIPTOP_DIRECTORY` / `FLIPTOP_PROFILES_BY_ID`).
 * - Instantiated lazily via `getCatalogMc` / `ensureMcFromPool` to keep save files compact.
 */
export const MC_POOL: MCTemplate[] = [
  ...STARTER_MCS,
  ...FLIPTOP_PLAYABLE_TEMPLATES,
];

export const MC_POOL_BY_ID: Record<string, MCTemplate> = Object.fromEntries(MC_POOL.map((m) => [m.id, m]));

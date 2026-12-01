import { describe, expect, it } from 'vitest';
import {
  BAR_LINES,
  BEATS,
  COMBOS,
  DRILLS,
  GEAR,
  JUDGES,
  MC_POOL,
  POPUP_LINES,
  STAFF_CANDIDATES,
  STATION_DEFS,
  STUDIO_TIERS,
  TACTICS,
  TACTIC_LIST,
  TOURNAMENTS,
  TRAITS,
  VENUES,
  VENUES_BY_ID,
} from '../index';
import { createRng, hashSeed } from '@/lib/rng';
import { BATTLE_TACTICS, CORE_STAT_KEYS, SAVE_VERSION, STAT_CAP } from '@/types/game';

describe('LIPTAP starter data contracts', () => {
  it('has valid, non-empty collections with unique ids', () => {
    const checkUnique = (name: string, items: { id: string }[]) => {
      expect(items.length, `${name} should not be empty`).toBeGreaterThan(0);
      const ids = items.map((x) => x.id);
      expect(new Set(ids).size, `${name} has duplicate ids`).toBe(ids.length);
    };
    checkUnique('MC_POOL', MC_POOL);
    checkUnique('DRILLS', DRILLS);
    checkUnique('COMBOS', COMBOS);
    checkUnique('VENUES', VENUES);
    checkUnique('TOURNAMENTS', TOURNAMENTS);
    checkUnique('GEAR', GEAR);
    checkUnique('BEATS', BEATS);
    checkUnique('JUDGES', JUDGES);
    checkUnique('BAR_LINES', BAR_LINES);
    checkUnique('POPUP_LINES', POPUP_LINES);
  });

  it('has balanced rock-paper-scissors tactic counters and coverage', () => {
    expect(TACTIC_LIST.length).toBe(BATTLE_TACTICS.length);
    for (const tactic of TACTIC_LIST) {
      expect(tactic.beats.length).toBe(2);
      expect(tactic.beats).not.toContain(tactic.id);
      expect(BAR_LINES.some((b) => b.tactic === tactic.id)).toBe(true);
    }
  });

  it('covers every tactic, bar tier, and battle language with original templates', () => {
    expect(BAR_LINES.length).toBeGreaterThan(150);
    expect(new Set(BAR_LINES.map((bar) => bar.text)).size).toBe(BAR_LINES.length);
    for (const tactic of BATTLE_TACTICS) {
      for (const power of [1, 2, 3]) {
        for (const language of ['tagalog', 'bisaya', 'english', 'taglish']) {
          expect(BAR_LINES.some((bar) => bar.tactic === tactic && bar.power === power && bar.language === language)).toBe(true);
        }
      }
    }
  });

  it('references only valid stations, drills, traits, and venues', () => {
    const drillIds = new Set(DRILLS.map((d) => d.id));
    for (const d of DRILLS) {
      expect(STATION_DEFS[d.station]).toBeDefined();
    }
    for (const c of COMBOS) {
      expect(drillIds.has(c.drillIds[0])).toBe(true);
      expect(drillIds.has(c.drillIds[1])).toBe(true);
      if (c.grantsTrait) expect(TRAITS[c.grantsTrait]).toBeDefined();
    }
    for (const t of TOURNAMENTS) {
      for (const venueId of Object.values(t.venueByRound)) {
        if (venueId) expect(VENUES_BY_ID[venueId]).toBeDefined();
      }
    }
    for (const mc of MC_POOL) {
      for (const stat of CORE_STAT_KEYS) {
        expect(mc.stats[stat]).toBeGreaterThanOrEqual(1);
        expect(mc.stats[stat]).toBeLessThanOrEqual(STAT_CAP);
        expect(mc.potential[stat]).toBeGreaterThanOrEqual(mc.stats[stat]);
        expect(mc.potential[stat]).toBeLessThanOrEqual(STAT_CAP);
      }
      for (const trait of mc.traits) {
        expect(TRAITS[trait]).toBeDefined();
      }
      for (const tactic of mc.knownTactics) {
        expect(TACTICS[tactic]).toBeDefined();
      }
    }
    expect(STAFF_CANDIDATES.length).toBeGreaterThanOrEqual(4);
    expect(STUDIO_TIERS.length).toBe(5);
    expect(SAVE_VERSION).toBe(4);
  });

  it('produces deterministic RNG sequences for identical seeds', () => {
    const a = createRng(hashSeed('liptap-isabuhay'));
    const b = createRng(hashSeed('liptap-isabuhay'));
    const seqA = Array.from({ length: 8 }, () => a.int(1, 100));
    const seqB = Array.from({ length: 8 }, () => b.int(1, 100));
    expect(seqA).toEqual(seqB);
  });
});

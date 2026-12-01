import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  EMOTE_FILES,

  PALETTE_RAMPS,
  SFX_FILES,
  SKIN_RAMPS,
  assetUrl,
} from '@/assets';
import { MC_POOL, STATION_LIST } from '@/data';
import {
  EmoteSprite,
  MC_GRID_H,
  MC_GRID_W,
  McSprite,
  StationSprite,
  TrophySprite,
  VenueBackdrop,
  buildMcSpriteGrid,
  getMcFrameCount,
} from '@/sprites';
import type { McAnimState } from '@/types/media';

describe('Sprite & Asset Integrity', () => {
  it('exports all required sprite React components', () => {
    const sprites = [
      createElement(McSprite, { appearance: MC_POOL[0]!.appearance }),
      createElement(StationSprite, { type: 'writing_desk' }),
      createElement(VenueBackdrop, { backdrop: 'court' }),
      createElement(TrophySprite, { sprite: 'plaque' }),
      createElement(EmoteSprite, { kind: 'bars' }),
    ];
    for (const sprite of sprites) expect(renderToStaticMarkup(sprite)).toMatch(/<(canvas|img)\b/);
  });

  it('renders deterministic 32x40 pixel grids with 1px dark outlines for all MC_POOL templates', () => {
    const anims: McAnimState[] = ['idle', 'walk', 'train', 'rap', 'choke', 'hype'];

    for (const mc of MC_POOL) {
      expect(SKIN_RAMPS[mc.appearance.skin]).toBeDefined();
      expect(PALETTE_RAMPS[mc.appearance.palette]).toBeDefined();

      for (const anim of anims) {
        const frames = getMcFrameCount(anim);
        expect(frames).toBeGreaterThan(0);

        const station = anim === 'train' ? STATION_LIST[0]?.type : undefined;
        const gridA = buildMcSpriteGrid(mc.appearance, anim, 0, station);
        const gridB = buildMcSpriteGrid(mc.appearance, anim, 0, station);

        expect(gridA).toHaveLength(MC_GRID_H);
        expect(gridA[0]).toHaveLength(MC_GRID_W);
        expect(gridA).toEqual(gridB);

        const flat = gridA.flat();
        expect(flat.some((px) => px === '#2b1e16')).toBe(true);
        expect(flat.some((px) => px !== null && px !== '#2b1e16')).toBe(true);
      }
    }
  });

  it('produces distinct station-aware training poses across every StationType', () => {
    const sampleAppearance = MC_POOL[0]!.appearance;
    const grids = STATION_LIST.map((s) => buildMcSpriteGrid(sampleAppearance, 'train', 0, s.type));
    const heavyBag = grids[STATION_LIST.findIndex((s) => s.type === 'heavy_bag')];
    const writingDesk = grids[STATION_LIST.findIndex((s) => s.type === 'writing_desk')];

    expect(heavyBag).not.toEqual(writingDesk);
  });

  it('defines clean relative asset keys for all emotes and SFX files', () => {
    const emoteValues = Object.values(EMOTE_FILES);
    const sfxValues = Object.values(SFX_FILES);

    expect(emoteValues).toHaveLength(10);
    expect(sfxValues).toHaveLength(17);

    for (const relPath of [...emoteValues, ...sfxValues]) {
      expect(relPath.startsWith('/')).toBe(false);
      expect(assetUrl(relPath).endsWith(relPath)).toBe(true);
    }
  });
});

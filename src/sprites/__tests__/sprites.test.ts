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
  MC_OUTLINE_COLOR,
  McPortrait,
  McSprite,
  PixelIcon,
  StationSprite,
  TrophySprite,
  VenueBackdrop,
  buildMcSpriteGrid,
  getMcFrameCount,
  type IsoDir,
  type PixelIconName,
} from '@/sprites';
import {
  isoPropArt,
  isoStationArt,
  isoTileArt,
  pixelIconArt,
  portraitArt,
} from '@/sprites/roomArt';
import type { McAnimState } from '@/types/media';

const ALL_PIXEL_ICONS: PixelIconName[] = [
  'cash', 'fame', 'calendar', 'play', 'fast', 'pause',
  'studio', 'crew', 'battle', 'trophy', 'log', 'build',
  'expand', 'staff', 'combos', 'menu', 'settings', 'bell',
  'save', 'sound_on', 'sound_off', 'mic', 'flame', 'star',
];

describe('Sprite & Asset Integrity', () => {
  it('exports all required sprite React components', () => {
    const sample = MC_POOL[0]!;
    const sprites = [
      createElement(McSprite, { appearance: sample.appearance, shadow: true, dir: 'se' }),
      createElement(McPortrait, { appearance: sample.appearance, mcId: sample.id, size: 48 }),
      createElement(McPortrait, { appearance: sample.appearance, mcId: 'unknown-mc', size: 72, facing: 'left' }),
      createElement(StationSprite, { type: 'writing_desk' }),
      createElement(VenueBackdrop, { backdrop: 'court' }),
      createElement(TrophySprite, { sprite: 'plaque' }),
      createElement(EmoteSprite, { kind: 'bars' }),
    ];
    for (const sprite of sprites) expect(renderToStaticMarkup(sprite)).toMatch(/<(canvas|img)\b/);
  });

  it('renders all 24 PixelIcon glyphs with crisp img or outlined svg fallback and accessible labels', () => {
    for (const name of ALL_PIXEL_ICONS) {
      const decorative = renderToStaticMarkup(createElement(PixelIcon, { name }));
      expect(decorative).toMatch(/<(img|svg)\b/);
      expect(decorative).toContain('aria-hidden="true"');

      const labeled = renderToStaticMarkup(createElement(PixelIcon, { name, size: 24, label: `${name} icon` }));
      expect(labeled).toContain(`${name} icon`);
      expect(labeled).not.toContain('aria-hidden="true"');
    }
  });

  it('renders deterministic 32x40 pixel grids with #2a1d15 outlines and grounded feet for all MC_POOL templates', () => {
    const anims: McAnimState[] = ['idle', 'walk', 'train', 'rap', 'choke', 'hype'];

    for (const mc of MC_POOL) {
      expect(SKIN_RAMPS[mc.appearance.skin]).toBeDefined();
      expect(PALETTE_RAMPS[mc.appearance.palette]).toBeDefined();

      for (const anim of anims) {
        const frames = getMcFrameCount(anim);
        expect(frames).toBe(4);

        const station = anim === 'train' ? STATION_LIST[0]?.type : undefined;
        const gridA = buildMcSpriteGrid(mc.appearance, anim, 0, station, 'se');
        const gridB = buildMcSpriteGrid(mc.appearance, anim, 0, station, 'se');

        expect(gridA).toHaveLength(MC_GRID_H);
        expect(gridA[0]).toHaveLength(MC_GRID_W);
        expect(gridA).toEqual(gridB);

        const flat = gridA.flat();
        expect(flat.some((px) => px === MC_OUTLINE_COLOR)).toBe(true);
        expect(flat.some((px) => px !== null && px !== MC_OUTLINE_COLOR)).toBe(true);

        // Bottom 1px margin (y = 39) stays clean across all frames
        expect(gridA[39]!.every((px) => px === null)).toBe(true);

        if (anim === 'idle') {
          expect(gridA[37]!.some((px) => px !== null && px !== MC_OUTLINE_COLOR)).toBe(true);
          expect(gridA[38]!.some((px) => px === MC_OUTLINE_COLOR)).toBe(true);
        }
      }
    }
  }, 15_000);

  it('supports 4 isometric directions where sw mirrors se, nw mirrors ne, and front differs from back', () => {
    const sample = MC_POOL[0]!.appearance;
    const dirs: IsoDir[] = ['se', 'sw', 'ne', 'nw'];
    const grids = Object.fromEntries(
      dirs.map((d) => [d, buildMcSpriteGrid(sample, 'idle', 0, undefined, d)]),
    ) as Record<IsoDir, ReturnType<typeof buildMcSpriteGrid>>;

    expect(grids.sw).toEqual(grids.se.map((row) => row.slice().reverse()));
    expect(grids.nw).toEqual(grids.ne.map((row) => row.slice().reverse()));
    expect(grids.se).not.toEqual(grids.ne);
  });

  it('produces distinct station-aware training poses across every StationType', () => {
    const sampleAppearance = MC_POOL[0]!.appearance;
    const grids = STATION_LIST.map((s) => buildMcSpriteGrid(sampleAppearance, 'train', 1, s.type, 'se'));
    const heavyBag = grids[STATION_LIST.findIndex((s) => s.type === 'heavy_bag')];
    const writingDesk = grids[STATION_LIST.findIndex((s) => s.type === 'writing_desk')];
    const beatStation = grids[STATION_LIST.findIndex((s) => s.type === 'beat_station')];

    expect(heavyBag).not.toEqual(writingDesk);
    expect(beatStation).not.toEqual(writingDesk);
  });

  it('exposes optional roomArt glob helpers without throwing', () => {
    const checks = [
      isoStationArt('writing_desk'),
      isoPropArt('tricycle'),
      isoTileArt('wood_a'),
      pixelIconArt('cash'),
      portraitArt(MC_POOL[0]!.id),
      portraitArt(undefined),
    ];
    for (const url of checks) {
      if (url !== undefined) {
        expect(url).toMatch(/assets\/art\/.+\.png$/);
      }
    }
    expect(portraitArt(undefined)).toBeUndefined();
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

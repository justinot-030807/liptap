import { DEFAULT_STARTER } from '@/data/defaultStarter';
import type { StationType, TrophyDef, VenueDef } from '@/types/game';
import { assetUrl } from './palettes';

/** Non-uniform CSS `border-image-slice` insets (px) for asymmetric 9-slice art such as banners. */
export interface UiFrameSlice {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** Verified static UI 9-slice / medallion asset entry under `public/assets/ui/`. */
export interface UiFrameAsset {
  /** Resolved public URL via `assetUrl(...)` (`./assets/ui/...` for GitHub Pages & offline PWA). */
  src: string;
  /** Natural pixel width of the PNG. */
  width: number;
  /** Natural pixel height of the PNG. */
  height: number;
  /** CSS `border-image-slice` inset(s) in source pixels. */
  slicePx: number | UiFrameSlice;
  /** Ready-to-use CSS `border-image-slice` value (includes `fill` for solid panels). */
  borderImageSlice: string;
  /** `true` when the interior is painted; `false` for hollow transparent-center frames. */
  filled: boolean;
}

/**
 * Venue stage backdrop illustrations (`public/assets/art/venues/*.webp`).
 * Keys are exhaustively checked against `VenueDef['backdrop']`.
 */
export const VENUE_ART: Record<VenueDef['backdrop'], string> = {
  court: assetUrl('assets/art/venues/court.webp'),
  bar: assetUrl('assets/art/venues/bar.webp'),
  club: assetUrl('assets/art/venues/club.webp'),
  tent: assetUrl('assets/art/venues/tent.webp'),
  dome: assetUrl('assets/art/venues/dome.webp'),
  arena: assetUrl('assets/art/venues/arena.webp'),
};

/**
 * Studio training station pixel-art sprites (`public/assets/art/stations/*.png`).
 * Keys are exhaustively checked against `StationType`.
 */
export const STATION_ART: Record<StationType, string> = {
  writing_desk: assetUrl('assets/art/stations/writing_desk.png'),
  vocal_booth: assetUrl('assets/art/stations/vocal_booth.png'),
  cypher_corner: assetUrl('assets/art/stations/cypher_corner.png'),
  heavy_bag: assetUrl('assets/art/stations/heavy_bag.png'),
  video_lab: assetUrl('assets/art/stations/video_lab.png'),
  beat_station: assetUrl('assets/art/stations/beat_station.png'),
};

/**
 * Curated CC0 Kenney `UI Pack - Pixel Adventure` frames, buttons, banners, slots, badges, and bars
 * stored under `public/assets/ui/`.
 */
export const UI_FRAME_ART = {
  panelCream: {
    src: assetUrl('assets/ui/panel-cream.png'),
    width: 32,
    height: 32,
    slicePx: 5,
    borderImageSlice: '5 fill',
    filled: true,
  },
  panelCreamOrnate: {
    src: assetUrl('assets/ui/panel-cream-ornate.png'),
    width: 32,
    height: 32,
    slicePx: 12,
    borderImageSlice: '12 fill',
    filled: true,
  },
  panelWood: {
    src: assetUrl('assets/ui/panel-wood.png'),
    width: 32,
    height: 32,
    slicePx: 4,
    borderImageSlice: '4 fill',
    filled: true,
  },
  panelEnamel: {
    src: assetUrl('assets/ui/panel-enamel.png'),
    width: 32,
    height: 32,
    slicePx: 5,
    borderImageSlice: '5 fill',
    filled: true,
  },
  frameEnamel: {
    src: assetUrl('assets/ui/frame-enamel.png'),
    width: 32,
    height: 32,
    slicePx: 6,
    borderImageSlice: '6',
    filled: false,
  },
  buttonNormal: {
    src: assetUrl('assets/ui/button-normal.png'),
    width: 16,
    height: 12,
    slicePx: 3,
    borderImageSlice: '3 fill',
    filled: true,
  },
  buttonPressed: {
    src: assetUrl('assets/ui/button-pressed.png'),
    width: 16,
    height: 16,
    slicePx: 4,
    borderImageSlice: '4 fill',
    filled: true,
  },
  buttonCrimson: {
    src: assetUrl('assets/ui/button-crimson.png'),
    width: 16,
    height: 12,
    slicePx: 3,
    borderImageSlice: '3 fill',
    filled: true,
  },
  banner: {
    src: assetUrl('assets/ui/banner.png'),
    width: 96,
    height: 32,
    slicePx: { top: 8, right: 32, bottom: 12, left: 32 },
    borderImageSlice: '8 32 12 32 fill',
    filled: true,
  },
  slot: {
    src: assetUrl('assets/ui/slot.png'),
    width: 32,
    height: 32,
    slicePx: 9,
    borderImageSlice: '9 fill',
    filled: true,
  },
  badgeHex: {
    src: assetUrl('assets/ui/badge-hex.png'),
    width: 32,
    height: 32,
    slicePx: 11,
    borderImageSlice: '11 fill',
    filled: true,
  },
  barBg: {
    src: assetUrl('assets/ui/bar-bg.png'),
    width: 16,
    height: 16,
    slicePx: 4,
    borderImageSlice: '4 fill',
    filled: true,
  },
  barFill: {
    src: assetUrl('assets/ui/bar-fill.png'),
    width: 10,
    height: 10,
    slicePx: 3,
    borderImageSlice: '3 fill',
    filled: true,
  },
  barFillCrimson: {
    src: assetUrl('assets/ui/bar-fill-crimson.png'),
    width: 10,
    height: 10,
    slicePx: 3,
    borderImageSlice: '3 fill',
    filled: true,
  },
} as const satisfies Record<string, UiFrameAsset>;

export type UiFrameKey = keyof typeof UI_FRAME_ART;

/** Convenience helper returning crisp pixel-art CSS `border-image` properties for a `UI_FRAME_ART` entry. */
export function uiBorderImageStyle(
  key: UiFrameKey,
  pixelScale = 2,
): {
  borderImageSource: string;
  borderImageSlice: string;
  borderImageWidth: string;
  borderImageRepeat: 'stretch';
} {
  const asset: UiFrameAsset = UI_FRAME_ART[key];
  const s = asset.slicePx;
  const borderImageWidth =
    typeof s === 'number'
      ? `${s * pixelScale}px`
      : `${s.top * pixelScale}px ${s.right * pixelScale}px ${s.bottom * pixelScale}px ${s.left * pixelScale}px`;
  return {
    borderImageSource: `url("${asset.src}")`,
    borderImageSlice: asset.borderImageSlice,
    borderImageWidth,
    borderImageRepeat: 'stretch',
  };
}

/** Key promotional & atmospheric cover illustrations under `public/assets/art/`. */
export const KEY_ART = {
  studioCover: assetUrl('assets/art/barangay-studio.webp'),
  studioCoverSmall: assetUrl('pwa/studio-cover-small.webp'),
  nightCourt: assetUrl('assets/art/barangay-night.webp'),
} as const;

export type KeyArtKey = keyof typeof KEY_ART;

/**
 * Championship trophy pixel-art sprites (`public/assets/art/trophies/*.png`).
 * Keys are exhaustively checked against `TrophyDef['sprite']`.
 */
export const TROPHY_ART: Record<TrophyDef['sprite'], string> = {
  plaque: assetUrl('assets/art/trophies/plaque.png'),
  mic_bronze: assetUrl('assets/art/trophies/mic_bronze.png'),
  mic_silver: assetUrl('assets/art/trophies/mic_silver.png'),
  mic_gold: assetUrl('assets/art/trophies/mic_gold.png'),
  belt: assetUrl('assets/art/trophies/belt.png'),
  chain: assetUrl('assets/art/trophies/chain.png'),
};

/** Recurring cast character sprites under `public/assets/art/cast/`. */
export const CAST_ART = {
  host: assetUrl('assets/art/cast/host.png'),
} as const;

export type CastArtKey = keyof typeof CAST_ART;

/**
 * True 2:1 isometric studio station sprites (`public/assets/art/iso/stations/*.png`).
 * Keys are exhaustively checked against `StationType`.
 * Anchored to the bottom-center of each station's 2:1 isometric tile footprint
 * (`2x1`: 96x64, `1x2`: 96x80, `2x2`: 128x96).
 */
export const ISO_STATION_ART: Record<StationType, string> = {
  writing_desk: assetUrl('assets/art/iso/stations/writing_desk.png'),
  vocal_booth: assetUrl('assets/art/iso/stations/vocal_booth.png'),
  cypher_corner: assetUrl('assets/art/iso/stations/cypher_corner.png'),
  heavy_bag: assetUrl('assets/art/iso/stations/heavy_bag.png'),
  video_lab: assetUrl('assets/art/iso/stations/video_lab.png'),
  beat_station: assetUrl('assets/art/iso/stations/beat_station.png'),
};

/**
 * True 2:1 isometric decorative studio & barangay props (`public/assets/art/iso/props/*.png`).
 */
export const ISO_PROP_ART = {
  plant: assetUrl('assets/art/iso/props/plant.png'),
  fan: assetUrl('assets/art/iso/props/fan.png'),
  sofa: assetUrl('assets/art/iso/props/sofa.png'),
  water_jug: assetUrl('assets/art/iso/props/water_jug.png'),
  vinyl_rack: assetUrl('assets/art/iso/props/vinyl_rack.png'),
  corkboard: assetUrl('assets/art/iso/props/corkboard.png'),
  mini_fridge: assetUrl('assets/art/iso/props/mini_fridge.png'),
  boxes: assetUrl('assets/art/iso/props/boxes.png'),
  door: assetUrl('assets/art/iso/props/door.png'),
  tricycle: assetUrl('assets/art/iso/props/tricycle.png'),
} as const;

export type IsoPropKey = keyof typeof ISO_PROP_ART;

/**
 * True 2:1 isometric ground & cutaway wall tiles (`public/assets/art/iso/tiles/*.png`).
 */
export const ISO_TILE_ART = {
  wood_a: assetUrl('assets/art/iso/tiles/wood_a.png'),
  wood_b: assetUrl('assets/art/iso/tiles/wood_b.png'),
  grass: assetUrl('assets/art/iso/tiles/grass.png'),
  sidewalk: assetUrl('assets/art/iso/tiles/sidewalk.png'),
  road: assetUrl('assets/art/iso/tiles/road.png'),
  wall_left: assetUrl('assets/art/iso/tiles/wall_left.png'),
  wall_right: assetUrl('assets/art/iso/tiles/wall_right.png'),
} as const;

export type IsoTileKey = keyof typeof ISO_TILE_ART;

/**
 * Crisp 16x16 Kairosoft-style HUD pixel icons (`public/assets/art/icons/*.png`).
 */
export const PIXEL_ICON_ART = {
  cash: assetUrl('assets/art/icons/cash.png'),
  fame: assetUrl('assets/art/icons/fame.png'),
  calendar: assetUrl('assets/art/icons/calendar.png'),
  play: assetUrl('assets/art/icons/play.png'),
  fast: assetUrl('assets/art/icons/fast.png'),
  pause: assetUrl('assets/art/icons/pause.png'),
  studio: assetUrl('assets/art/icons/studio.png'),
  crew: assetUrl('assets/art/icons/crew.png'),
  battle: assetUrl('assets/art/icons/battle.png'),
  trophy: assetUrl('assets/art/icons/trophy.png'),
  log: assetUrl('assets/art/icons/log.png'),
  build: assetUrl('assets/art/icons/build.png'),
  expand: assetUrl('assets/art/icons/expand.png'),
  staff: assetUrl('assets/art/icons/staff.png'),
  combos: assetUrl('assets/art/icons/combos.png'),
  menu: assetUrl('assets/art/icons/menu.png'),
  settings: assetUrl('assets/art/icons/settings.png'),
  bell: assetUrl('assets/art/icons/bell.png'),
  save: assetUrl('assets/art/icons/save.png'),
  sound_on: assetUrl('assets/art/icons/sound_on.png'),
  sound_off: assetUrl('assets/art/icons/sound_off.png'),
  mic: assetUrl('assets/art/icons/mic.png'),
  flame: assetUrl('assets/art/icons/flame.png'),
  star: assetUrl('assets/art/icons/star.png'),
} as const;

export type PixelIconKey = keyof typeof PIXEL_ICON_ART;

/**
 * Hand-crafted 64x64 pixel-art starter MC portraits (`public/assets/art/portraits/<id>.png`).
 */
export const PORTRAIT_ART: Partial<Record<string, string>> = {
  [DEFAULT_STARTER.id]: assetUrl(`assets/art/portraits/${DEFAULT_STARTER.id}.png`),
  'mc-tito-barbs': assetUrl('assets/art/portraits/mc-tito-barbs.png'),
  'mc-pluma-verde': assetUrl('assets/art/portraits/mc-pluma-verde.png'),
  'mc-kid-bagyo': assetUrl('assets/art/portraits/mc-kid-bagyo.png'),
};

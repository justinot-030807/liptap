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

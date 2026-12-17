import type { IsoPropKey } from '@/assets/artManifest';
import type { StudioStation } from '@/types/game';
import { tileKey } from './isoMath';

export interface PropAnchorSpec {
  w: number;
  h: number;
  ax: number;
  ay: number;
}

/** Exact native dimensions & iso ground-center anchors locked with `k1-iso-art` (#57). */
export const PROP_SPECS: Record<IsoPropKey, PropAnchorSpec> = {
  plant: { w: 48, h: 48, ax: 24, ay: 42 },
  fan: { w: 48, h: 48, ax: 24, ay: 42 },
  sofa: { w: 64, h: 48, ax: 32, ay: 34 },
  water_jug: { w: 48, h: 48, ax: 24, ay: 38 },
  vinyl_rack: { w: 48, h: 48, ax: 24, ay: 36 },
  corkboard: { w: 48, h: 48, ax: 24, ay: 30 },
  mini_fridge: { w: 48, h: 48, ax: 24, ay: 36 },
  boxes: { w: 48, h: 48, ax: 24, ay: 36 },
  door: { w: 48, h: 48, ax: 24, ay: 39 },
  tricycle: { w: 64, h: 48, ax: 32, ay: 34 },
};

export interface IsoPropPlacement {
  id: string;
  key: IsoPropKey;
  /** Fractional grid anchor where the prop's ground point `(ax, ay)` touches the floor/grass. */
  gx: number;
  gy: number;
  /** Integer tile reserved softly so idle walkers steer around interior props (still buildable!). */
  tileX?: number;
  tileY?: number;
  /** Flip horizontally (props default angled along +gx/SE; flip aligns to +gy/SW). */
  flipX?: boolean;
  /** Subtle extra shadow radius scale. */
  shadowScale?: number;
}

export type WallSide = 'left' | 'right';

export type WallOrnamentKind =
  | 'window'
  | 'foam'
  | 'poster_fliptop'
  | 'poster_dos'
  | 'corkboard'
  | 'door'
  | 'trophy'
  | 'play_plaque';

export interface WallOrnament {
  id: string;
  side: WallSide;
  /** Fractional coordinate along the wall (`gy` for left wall, `gx` for right wall). */
  pos: number;
  kind: WallOrnamentKind;
  million?: boolean;
}

export interface StudioDecorPlan {
  interiorProps: IsoPropPlacement[];
  exteriorProps: IsoPropPlacement[];
  wallOrnaments: WallOrnament[];
  /** Softly avoided by A* walkers; NEVER blocks building or moving stations. */
  walkerBlockedProps: Set<string>;
}

/**
 * Compute cozy, non-blocking Kairosoft perimeter decor, wall dressing, and exterior barangay accents
 * tailored to the current room size, tier, station occupancy, trophies, and viral video milestones.
 */
export function getStudioDecor(
  w: number,
  h: number,
  tier: number,
  occupiedCells: ReadonlyMap<string, StudioStation>,
  trophyCount: number,
  peakViews: number,
): StudioDecorPlan {
  const interiorProps: IsoPropPlacement[] = [];
  const walkerBlockedProps = new Set<string>();
  const claimed = new Set<string>();

  const tryPlaceInterior = (
    id: string,
    key: IsoPropKey,
    tx: number,
    ty: number,
    offsetX: number,
    offsetY: number,
    flipX = false,
    shadowScale = 1,
  ) => {
    if (tx < 0 || ty < 0 || tx >= w || ty >= h) return false;
    const k = tileKey(tx, ty);
    if (occupiedCells.has(k) || claimed.has(k)) return false;
    claimed.add(k);
    walkerBlockedProps.add(k);
    interiorProps.push({
      id,
      key,
      gx: tx + offsetX,
      gy: ty + offsetY,
      tileX: tx,
      tileY: ty,
      flipX,
      shadowScale,
    });
    return true;
  };

  // Back-right corner & right back wall (gy = 0) — lush, cozy & reads immediately on Tier 1 (6x5)!
  tryPlaceInterior('prop-plant-ne', 'plant', w - 1, 0, 0.62, 0.34, false, 0.85);
  tryPlaceInterior('prop-vinyl-back', 'vinyl_rack', w - 2, 0, 0.52, 0.36, false, 1.0);
  tryPlaceInterior('prop-fridge-east', 'mini_fridge', w - 1, 1, 0.58, 0.44, true, 0.95);
  if (h >= 5) {
    tryPlaceInterior('prop-sofa-east', 'sofa', w - 1, 2, 0.54, 0.55, true, 1.25);
  }
  if (w >= 8) {
    tryPlaceInterior('prop-boxes-back', 'boxes', w - 3, 0, 0.48, 0.36, false, 0.9);
  }

  // Left back wall (gx = 0) — classic Pinoy electric fan, blue 5-gal water jug, and gear boxes.
  tryPlaceInterior('prop-fan-west', 'fan', 0, 1, 0.38, 0.52, true, 0.78);
  tryPlaceInterior('prop-water-west', 'water_jug', 0, 2, 0.38, 0.52, true, 0.82);
  if (h >= 5) {
    tryPlaceInterior('prop-boxes-west', 'boxes', 0, 3, 0.4, 0.54, false, 0.92);
  }
  // Keep (0, h-1) open right inside the entry door so walkers can breathe!
  if (w >= 6 && h >= 5) {
    tryPlaceInterior('prop-plant-se', 'plant', w - 1, h - 1, 0.42, 0.42, false, 0.8);
  }
  if (tier >= 2 && w >= 8) {
    tryPlaceInterior('prop-plant-mid-n', 'plant', Math.floor(w / 2), 0, 0.52, 0.34, false, 0.8);
  }
  if (tier >= 3 && h >= 7) {
    tryPlaceInterior('prop-vinyl-west', 'vinyl_rack', 0, 4, 0.38, 0.52, true, 0.95);
    tryPlaceInterior('prop-fan-east', 'fan', w - 1, h - 2, 0.62, 0.52, false, 0.78);
  }
  if (tier >= 4 && w >= 12) {
    tryPlaceInterior('prop-sofa-north', 'sofa', w - 4, 0, 0.5, 0.38, false, 1.25);
  }

  // Exterior barangay perimeter props (on the grass ring outside [0..w-1, 0..h-1], clear of the diorama slab lip).
  const exteriorProps: IsoPropPlacement[] = [
    { id: 'ext-plant-nw', key: 'plant', gx: -0.95, gy: 0.4, shadowScale: 1.0 },
    { id: 'ext-plant-w-mid', key: 'plant', gx: -0.95, gy: Math.max(1.8, h * 0.48), shadowScale: 0.95 },
    { id: 'ext-boxes-w', key: 'boxes', gx: -1.1, gy: Math.min(h - 1.7, 2.2), flipX: true, shadowScale: 1.0 },
    { id: 'ext-plant-sw', key: 'plant', gx: 0.15, gy: h + 0.78, shadowScale: 0.9 },
    { id: 'ext-plant-s-mid', key: 'plant', gx: Math.max(2.2, w * 0.48), gy: h + 0.82, flipX: true, shadowScale: 0.88 },
    { id: 'ext-plant-ne', key: 'plant', gx: w + 0.65, gy: 0.5, flipX: true, shadowScale: 1.0 },
    { id: 'ext-plant-e-mid', key: 'plant', gx: w + 0.82, gy: h - 0.9, shadowScale: 0.92 },
    { id: 'ext-plant-back-n', key: 'plant', gx: Math.min(w - 1.5, 1.4), gy: -0.95, shadowScale: 0.95 },
    { id: 'ext-plant-back-e', key: 'plant', gx: w - 1.1, gy: -0.95, flipX: true, shadowScale: 0.95 },
  ];

  // Wall ornaments on the two angled interior cutaway walls (left: gx = 0, right: gy = 0).
  const wallOrnaments: WallOrnament[] = [];

  // Left wall (gx = 0): acoustic foam, corkboard, FlipTop poster, optional Dos Por Dos, entry door near front.
  wallOrnaments.push({ id: 'wall-foam-l1', side: 'left', pos: 0.55, kind: 'foam' });
  wallOrnaments.push({ id: 'wall-poster-ft', side: 'left', pos: 1.5, kind: 'poster_fliptop' });
  if (h >= 5) {
    wallOrnaments.push({ id: 'wall-cork-l', side: 'left', pos: 2.55, kind: 'corkboard' });
  }
  if (tier >= 2 && h >= 6) {
    wallOrnaments.push({ id: 'wall-poster-dos', side: 'left', pos: 3.55, kind: 'poster_dos' });
  }
  wallOrnaments.push({ id: 'wall-door-l', side: 'left', pos: h - 0.55, kind: 'door' });

  // Right wall (gy = 0): sunny window(s), acoustic foam, plus reactive trophies & YouTube play plaque.
  const win1 = Math.max(2.1, Math.min(w - 2.6, Math.floor(w * 0.45) + 0.2));
  wallOrnaments.push({ id: 'wall-foam-r1', side: 'right', pos: 0.65, kind: 'foam' });
  wallOrnaments.push({ id: 'wall-win-r1', side: 'right', pos: win1, kind: 'window' });
  if (w >= 10) {
    wallOrnaments.push({ id: 'wall-win-r2', side: 'right', pos: w - 3.2, kind: 'window' });
  }
  wallOrnaments.push({ id: 'wall-foam-r2', side: 'right', pos: w - 0.65, kind: 'foam' });

  // Reactive YouTube 100K / 1M Play Button plaque
  if (peakViews >= 100_000) {
    wallOrnaments.push({
      id: 'wall-play-plaque',
      side: 'right',
      pos: Math.max(1.3, win1 - 1.15),
      kind: 'play_plaque',
      million: peakViews >= 1_000_000,
    });
  }

  // Reactive gold mic trophy plaques (up to 3)
  const clampedTrophies = Math.min(3, Math.max(0, trophyCount));
  for (let i = 0; i < clampedTrophies; i++) {
    wallOrnaments.push({
      id: `wall-trophy-${i}`,
      side: 'right',
      pos: Math.min(w - 1.25, win1 + 1.35 + i * 0.68),
      kind: 'trophy',
    });
  }

  return {
    interiorProps,
    exteriorProps,
    wallOrnaments,
    walkerBlockedProps,
  };
}

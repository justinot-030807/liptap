import type { Footprint, GridPoint, StationDef, StationType, StudioStation } from '@/types/game';

/** Exact 2:1 isometric diamond tile dimensions in native 1:1 studio pixels. */
export const TILE_W = 64;
export const TILE_H = 32;
export const HALF_W = TILE_W / 2;
export const HALF_H = TILE_H / 2;

/** Cutaway interior wall vertical height (matches 32x56 wall segments: 40px + 16px 2:1 slope). */
export const WALL_H = 40;
/** Front 2:1 diorama foundation slab thickness beneath the studio floor. */
export const SLAB_H = 12;

export const MIN_ZOOM = 0.65;
export const MAX_ZOOM = 3;

export type IsoDir = 'se' | 'sw' | 'ne' | 'nw';

export interface IsoPoint {
  x: number;
  y: number;
}

export interface CameraState {
  /** World-space isometric X coordinate mapped to the viewport horizontal center. */
  x: number;
  /** World-space isometric Y coordinate mapped to the viewport vertical center. */
  y: number;
  /** CSS pixels per native studio pixel. */
  zoom: number;
}

export interface RoomBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  width: number;
  height: number;
  centerX: number;
  centerY: number;
}

export interface StationSpriteMetrics {
  w: number;
  h: number;
}

/** Native 1:1 isometric PNG dimensions locked with `k1-iso-art`. */
export const STATION_SPRITE_SIZE: Record<StationType, StationSpriteMetrics> = {
  writing_desk: { w: 96, h: 64 },
  beat_station: { w: 96, h: 64 },
  video_lab: { w: 96, h: 64 },
  heavy_bag: { w: 96, h: 80 },
  vocal_booth: { w: 128, h: 96 },
  cypher_corner: { w: 128, h: 96 },
};

export interface StationAnchor {
  /** Horizontal center of the station's isometric footprint bounding box. */
  x: number;
  /** South (front-bottom) tip Y of the station's isometric footprint diamond. */
  y: number;
  /** Top-left draw X in world isometric coordinates for the station sprite. */
  drawX: number;
  /** Top-left draw Y in world isometric coordinates for the station sprite. */
  drawY: number;
  /** Geometric center of the footprint diamond (for hit-targets & captions). */
  centerX: number;
  centerY: number;
  /** West / North / East / South isometric bounding box of the footprint diamond. */
  left: number;
  top: number;
  right: number;
  bottom: number;
  boxW: number;
  diamondH: number;
  spriteW: number;
  spriteH: number;
}

/** Project fractional grid coordinates `(gx, gy)` to exact 2:1 isometric world coordinates (north vertex of tile). */
export function gridToIso(gx: number, gy: number): IsoPoint {
  return {
    x: (gx - gy) * HALF_W,
    y: (gx + gy) * HALF_H,
  };
}

/** Inverse-project isometric world coordinates `(ix, iy)` to integer tile indices `(gx, gy)`. */
export function isoToGrid(ix: number, iy: number): { gx: number; gy: number } {
  return {
    gx: Math.floor((ix / HALF_W + iy / HALF_H) / 2),
    gy: Math.floor((iy / HALF_H - ix / HALF_W) / 2),
  };
}

/** Compute exact draw anchor and footprint bounding box for a station (`2x1`, `1x2`, or `2x2`). */
export function getStationAnchor(
  station: Pick<StudioStation, 'position' | 'type'>,
  def: Pick<StationDef, 'footprint'>,
): StationAnchor {
  const { x: gx, y: gy } = station.position;
  const { w: fw, h: fh } = def.footprint;
  const north = gridToIso(gx, gy);
  const left = (gx - gy - fh) * HALF_W;
  const right = (gx - gy + fw) * HALF_W;
  const top = north.y;
  const bottom = (gx + gy + fw + fh) * HALF_H;
  const boxW = (fw + fh) * HALF_W;
  const diamondH = (fw + fh) * HALF_H;
  const sprite = STATION_SPRITE_SIZE[station.type];
  const centerX = (left + right) / 2;
  const centerY = (top + bottom) / 2;

  return {
    x: centerX,
    y: bottom,
    drawX: north.x - fh * HALF_W,
    drawY: bottom - sprite.h,
    centerX,
    centerY,
    left,
    top,
    right,
    bottom,
    boxW,
    diamondH,
    spriteW: sprite.w,
    spriteH: sprite.h,
  };
}

/** World-space bounds covering the cutaway studio floor, back walls, and front foundation slab. */
export function getRoomBounds(w: number, h: number): RoomBounds {
  const minX = -h * HALF_W;
  const maxX = w * HALF_W;
  const minY = -WALL_H - 6;
  const maxY = (w + h) * HALF_H + SLAB_H;
  return {
    minX,
    maxX,
    minY,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
    centerX: (minX + maxX) / 2,
    centerY: (minY + maxY) / 2,
  };
}

/** Choose a cozy, crisp default camera framing the studio room across mobile and desktop viewports. */
export function getDefaultCamera(w: number, h: number, viewportW: number, viewportH: number): CameraState {
  const bounds = getRoomBounds(w, h);
  const safeW = Math.max(240, viewportW);
  const safeH = Math.max(240, viewportH);
  const isCompact = safeW < 640;

  // Account for cozy side grass margin, floating top status/pills, and front sidewalk/road strip.
  const targetW = bounds.width + (isCompact ? 24 : 96);
  const targetH = bounds.height + (isCompact ? 96 : 112);
  const fit = Math.min(safeW / targetW, safeH / targetH);

  // Prefer crisp integer / half-integer zoom steps so 1:1 pixel art stays razor sharp.
  let zoom = 1;
  if (fit >= 2.0) zoom = 2;
  else if (fit >= 1.55) zoom = 1.5;
  else if (fit >= 1.0) zoom = 1;
  else zoom = Math.max(MIN_ZOOM, Math.min(1, isCompact && w <= 6 ? 1 : Math.round(fit * 20) / 20));

  // Bias camera Y down toward the exterior road/skirt center (which extends 57 world px below
  // the room bounds center) so the full diorama floats cleanly above the bottom ticker/dock
  // on desktop (-39px screen at 1.5x) and balances the top sky gap on mobile (-28px at 1x).
  const verticalShift = isCompact ? 38 : 34;
  return clampCamera(
    {
      x: bounds.centerX,
      y: bounds.centerY + verticalShift,
      zoom,
    },
    w,
    h,
    safeW,
    safeH,
  );
}

/** Clamp camera center & zoom so the studio can never be panned off-screen. */
export function clampCamera(
  cam: CameraState,
  w: number,
  h: number,
  viewportW: number,
  viewportH: number,
): CameraState {
  const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, cam.zoom));
  const bounds = getRoomBounds(w, h);
  const padX = Math.max(72, Math.min(180, viewportW / (zoom * 3)));
  const padYTop = Math.max(56, Math.min(140, viewportH / (zoom * 3.5)));
  const padYBottom = Math.max(96, Math.min(200, viewportH / (zoom * 2.5)));

  return {
    x: Math.max(bounds.minX - padX, Math.min(bounds.maxX + padX, cam.x)),
    y: Math.max(bounds.minY - padYTop, Math.min(bounds.maxY + padYBottom, cam.y)),
    zoom,
  };
}

export function isCameraOffset(cam: CameraState, target: CameraState): boolean {
  const dx = (cam.x - target.x) * target.zoom;
  const dy = (cam.y - target.y) * target.zoom;
  return Math.hypot(dx, dy) > 64 || Math.abs(cam.zoom - target.zoom) > 0.35;
}

export function worldToScreen(
  wx: number,
  wy: number,
  cam: CameraState,
  viewportW: number,
  viewportH: number,
): IsoPoint {
  return {
    x: (wx - cam.x) * cam.zoom + viewportW / 2,
    y: (wy - cam.y) * cam.zoom + viewportH / 2,
  };
}

export function screenToWorld(
  sx: number,
  sy: number,
  cam: CameraState,
  viewportW: number,
  viewportH: number,
): IsoPoint {
  return {
    x: (sx - viewportW / 2) / cam.zoom + cam.x,
    y: (sy - viewportH / 2) / cam.zoom + cam.y,
  };
}

/** Map a grid movement delta to one of the 4 isometric chibi facing directions. */
export function deltaToIsoDir(dx: number, dy: number, fallback: IsoDir = 'se'): IsoDir {
  if (Math.abs(dx) < 1e-4 && Math.abs(dy) < 1e-4) return fallback;
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx > 0 ? 'se' : 'nw';
  }
  return dy > 0 ? 'sw' : 'ne';
}

/** Compute where an active training MC stands (in fractional grid coords) and which way they face. */
export function getTrainingStandSpot(
  station: Pick<StudioStation, 'position' | 'type'>,
  footprint: Footprint,
  gridSize: Footprint,
): { gx: number; gy: number; dir: IsoDir } {
  const { x, y } = station.position;
  switch (station.type) {
    case 'writing_desk':
    case 'beat_station':
    case 'video_lab': {
      // 2x1 desks sit along +gx with stool on the front-left (+gy) side; face NE toward the desk.
      const frontY = y + footprint.h < gridSize.h ? y + footprint.h + 0.04 : y + footprint.h - 0.14;
      return { gx: x + 0.88, gy: frontY, dir: 'ne' };
    }
    case 'heavy_bag': {
      // 1x2 stand sits along +gy with open punching space on the +gx side; face NW toward the bag.
      const frontX = x + footprint.w < gridSize.w ? x + footprint.w + 0.08 : x + footprint.w - 0.12;
      return { gx: frontX, gy: y + 1.05, dir: 'nw' };
    }
    case 'vocal_booth': {
      // 2x2 cutaway booth; step inside the front-left doorway facing the condenser mic (NE).
      return { gx: x + 0.78, gy: y + 1.44, dir: 'ne' };
    }
    case 'cypher_corner':
    default: {
      // 2x2 woven banig rug; mic & boombox occupy the back-right, stand front-left facing NE.
      return { gx: x + 0.74, gy: y + 1.42, dir: 'ne' };
    }
  }
}

export interface DepthSortable {
  id: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** Tie-breaker bias when two footprints overlap (e.g. MC standing on a cypher rug). */
  layerBias?: number;
  /** If set, guarantees this item renders after the referenced station id. */
  afterId?: string;
}

/**
 * Exact topological painter's sort for mixed 1x1, 2x1, 1x2, and 2x2 isometric footprints.
 * Prevents multi-tile station vs. walker occlusion glitches while staying O(n^2) on small counts (~15–30).
 */
export function sortIsoDepth<T extends DepthSortable>(items: readonly T[]): T[] {
  const n = items.length;
  if (n <= 1) return items.slice();

  const EPS = 0.001;
  const depthKey = (item: T) => (item.x0 + item.x1 + item.y0 + item.y1) * 0.5;
  const inDegree = new Int32Array(n);
  const edges: number[][] = Array.from({ length: n }, () => []);
  const idToIdx = new Map<string, number>();
  for (let i = 0; i < n; i++) idToIdx.set(items[i]!.id, i);

  for (let i = 0; i < n; i++) {
    const a = items[i]!;
    for (let j = i + 1; j < n; j++) {
      const b = items[j]!;
      // Explicit parent-before-occupant constraint (e.g. training MC standing on cypher_corner / vocal_booth).
      if (b.afterId === a.id) {
        edges[i]!.push(j);
        inDegree[j] = (inDegree[j] ?? 0) + 1;
        continue;
      }
      if (a.afterId === b.id) {
        edges[j]!.push(i);
        inDegree[i] = (inDegree[i] ?? 0) + 1;
        continue;
      }

      const aBeforeB = (a.x1 <= b.x0 + EPS || a.y1 <= b.y0 + EPS) && !(b.x1 <= a.x0 + EPS || b.y1 <= a.y0 + EPS);
      const bBeforeA = (b.x1 <= a.x0 + EPS || b.y1 <= a.y0 + EPS) && !(a.x1 <= b.x0 + EPS || a.y1 <= b.y0 + EPS);

      if (aBeforeB) {
        edges[i]!.push(j);
        inDegree[j] = (inDegree[j] ?? 0) + 1;
      } else if (bBeforeA) {
        edges[j]!.push(i);
        inDegree[i] = (inDegree[i] ?? 0) + 1;
      }
    }
  }

  const compare = (ia: number, ib: number) => {
    const a = items[ia]!;
    const b = items[ib]!;
    const dd = depthKey(a) - depthKey(b);
    if (Math.abs(dd) > 1e-4) return dd;
    const lb = (a.layerBias ?? 0) - (b.layerBias ?? 0);
    if (lb !== 0) return lb;
    return a.id.localeCompare(b.id);
  };

  const ready: number[] = [];
  for (let i = 0; i < n; i++) {
    if (inDegree[i] === 0) ready.push(i);
  }
  ready.sort(compare);

  const visited = new Uint8Array(n);
  const result: T[] = [];

  while (result.length < n) {
    let pick: number;
    if (ready.length > 0) {
      pick = ready.shift()!;
    } else {
      // Defensive cycle breaker (e.g. partial dynamic overlap): pick lowest remaining depth.
      pick = -1;
      for (let i = 0; i < n; i++) {
        if (!visited[i] && (pick === -1 || compare(i, pick) < 0)) pick = i;
      }
    }
    visited[pick] = 1;
    result.push(items[pick]!);
    for (const next of edges[pick]!) {
      if (visited[next]) continue;
      const deg = (inDegree[next] ?? 1) - 1;
      inDegree[next] = deg;
      if (deg === 0) {
        ready.push(next);
        ready.sort(compare);
      }
    }
  }

  return result;
}

export function tileKey(x: number, y: number): string {
  return `${x},${y}`;
}

export function sameTile(a: GridPoint | null, b: GridPoint | null): boolean {
  return Boolean(a && b && a.x === b.x && a.y === b.y);
}

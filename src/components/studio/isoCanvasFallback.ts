import type { IsoPropKey, IsoTileKey } from '@/assets/artManifest';
import type { StationType } from '@/types/game';
import { PROP_SPECS, type WallOrnament } from './isoDecor';
import { HALF_H, HALF_W, SLAB_H, TILE_H, TILE_W, WALL_H, gridToIso } from './isoMath';

const INK = '#2a1d15';
const WOOD_A = '#e9b970';
const WOOD_B = '#dfb065';
const WOOD_LIGHT = '#f5d291';
const WOOD_SEAM = '#be884d';
const GRASS_BASE = '#5ab858';
const GRASS_ALT = '#51ad50';
const GRASS_HI = '#7ad16d';
const GRASS_SHADE = '#3c8c3e';
const SIDEWALK_BASE = '#e7decb';
const SIDEWALK_SEAM = '#bfb39b';
const ROAD_BASE = '#47434b';
const ROAD_SPECK = '#58535d';
const TEAL = '#148f82';
const TEAL_DARK = '#0d635a';
const CREAM = '#fffdf5';
const GOLD = '#ffbe2e';
const GOLD_DARK = '#c9830c';
const CORAL = '#e64545';
const CORAL_DARK = '#a32828';

type CachedImageEntry = {
  img: HTMLImageElement | null;
  status: 'loading' | 'loaded' | 'error';
};

/** Lightweight shared image loader for isometric PNG assets; notifies listeners on load. */
export class IsoImageCache {
  private entries = new Map<string, CachedImageEntry>();
  private listeners = new Set<() => void>();

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  get(url: string | undefined): HTMLImageElement | null {
    if (!url || typeof Image === 'undefined') return null;
    const existing = this.entries.get(url);
    if (existing) return existing.status === 'loaded' ? existing.img : null;

    const img = new Image();
    const entry: CachedImageEntry = { img, status: 'loading' };
    this.entries.set(url, entry);

    img.decoding = 'async';
    img.onload = () => {
      entry.status = 'loaded';
      for (const fn of this.listeners) fn();
    };
    img.onerror = () => {
      entry.status = 'error';
      entry.img = null;
    };
    img.src = url;
    return null;
  }

  preload(urls: readonly (string | undefined)[]): void {
    for (const url of urls) this.get(url);
  }
}

export const sharedIsoImages = new IsoImageCache();

/** Trace a 2:1 isometric diamond whose north (top) vertex is at `(nx, ny)`. */
export function traceDiamond(ctx: CanvasRenderingContext2D, nx: number, ny: number, w = TILE_W, h = TILE_H): void {
  const hw = w / 2;
  const hh = h / 2;
  ctx.beginPath();
  ctx.moveTo(nx, ny);
  ctx.lineTo(nx + hw, ny + hh);
  ctx.lineTo(nx, ny + h);
  ctx.lineTo(nx - hw, ny + hh);
  ctx.closePath();
}

/** Trace a multi-tile `fw × fh` isometric footprint diamond starting at grid north `(gx, gy)`. */
export function traceFootprint(ctx: CanvasRenderingContext2D, gx: number, gy: number, fw: number, fh: number): void {
  const n = gridToIso(gx, gy);
  const e = gridToIso(gx + fw, gy);
  const s = gridToIso(gx + fw, gy + fh);
  const w = gridToIso(gx, gy + fh);
  ctx.beginPath();
  ctx.moveTo(n.x, n.y);
  ctx.lineTo(e.x, e.y);
  ctx.lineTo(s.x, s.y);
  ctx.lineTo(w.x, w.y);
  ctx.closePath();
}

/** Draw a crisp grounded translucent pixel ellipse under stations, props, and characters. */
export function drawGroundShadow(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, alpha = 0.28): void {
  ctx.save();
  ctx.fillStyle = `rgba(42, 29, 21, ${alpha})`;
  const x = Math.round(cx);
  const y = Math.round(cy);
  const w = Math.max(4, Math.round(rx));
  const h = Math.max(2, Math.round(ry));
  ctx.fillRect(x - w, y - Math.floor(h / 2), w * 2, h);
  if (w >= 6) {
    ctx.fillRect(x - w + 2, y - Math.floor(h / 2) - 1, (w - 2) * 2, h + 2);
  }
  ctx.restore();
}

/** Helper to draw a shaded 2:1 isometric extruded box for crisp procedural fallbacks. */
function drawIsoBox(
  ctx: CanvasRenderingContext2D,
  nx: number,
  ny: number,
  dx: number,
  dy: number,
  height: number,
  topCol: string,
  leftCol: string,
  rightCol: string,
  outline = true,
): void {
  const eX = nx + dx * 2;
  const eY = ny + dx;
  const wX = nx - dy * 2;
  const wY = ny + dy;
  const sX = nx + (dx - dy) * 2;
  const sY = ny + dx + dy;

  // Top face
  ctx.fillStyle = topCol;
  ctx.beginPath();
  ctx.moveTo(nx, ny - height);
  ctx.lineTo(eX, eY - height);
  ctx.lineTo(sX, sY - height);
  ctx.lineTo(wX, wY - height);
  ctx.closePath();
  ctx.fill();

  // Left (SW-facing) face
  ctx.fillStyle = leftCol;
  ctx.beginPath();
  ctx.moveTo(wX, wY - height);
  ctx.lineTo(sX, sY - height);
  ctx.lineTo(sX, sY);
  ctx.lineTo(wX, wY);
  ctx.closePath();
  ctx.fill();

  // Right (SE-facing) face
  ctx.fillStyle = rightCol;
  ctx.beginPath();
  ctx.moveTo(sX, sY - height);
  ctx.lineTo(eX, eY - height);
  ctx.lineTo(eX, eY);
  ctx.lineTo(sX, sY);
  ctx.closePath();
  ctx.fill();

  if (outline) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(nx, ny - height);
    ctx.lineTo(eX, eY - height);
    ctx.lineTo(eX, eY);
    ctx.lineTo(sX, sY);
    ctx.lineTo(wX, wY);
    ctx.lineTo(wX, wY - height);
    ctx.closePath();
    ctx.stroke();
  }
}

const fallbackTileCache = new Map<string, HTMLCanvasElement>();

function getFallbackTile(key: IsoTileKey, variant = 0): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const cacheKey = `${key}:${variant}`;
  const cached = fallbackTileCache.get(cacheKey);
  if (cached) return cached;

  const isWall = key === 'wall_left' || key === 'wall_right';
  const canvas = document.createElement('canvas');
  canvas.width = isWall ? 32 : TILE_W;
  canvas.height = isWall ? 56 : TILE_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;

  if (key === 'wall_left') {
    // Slopes down-left from (32, 0..40) to (0, 16..56) — sits along gx = 0.
    // Upper cream plaster
    ctx.fillStyle = '#f9f1dc';
    ctx.beginPath();
    ctx.moveTo(0, 16);
    ctx.lineTo(32, 0);
    ctx.lineTo(32, 23);
    ctx.lineTo(0, 39);
    ctx.closePath();
    ctx.fill();
    // Subtle wood chair rail
    ctx.fillStyle = '#a87039';
    ctx.beginPath();
    ctx.moveTo(0, 38);
    ctx.lineTo(32, 22);
    ctx.lineTo(32, 25);
    ctx.lineTo(0, 41);
    ctx.closePath();
    ctx.fill();
    // Jeepney-teal wainscoting
    ctx.fillStyle = TEAL;
    ctx.beginPath();
    ctx.moveTo(0, 41);
    ctx.lineTo(32, 25);
    ctx.lineTo(32, 37);
    ctx.lineTo(0, 53);
    ctx.closePath();
    ctx.fill();
    // Vertical wainscot bead grooves
    ctx.fillStyle = TEAL_DARK;
    for (const bx of [8, 16, 24]) {
      const topY = 41 - bx * 0.5;
      ctx.fillRect(bx, Math.round(topY), 1, 11);
    }
    // Wood baseboard trim
    ctx.fillStyle = '#7b4f28';
    ctx.beginPath();
    ctx.moveTo(0, 52);
    ctx.lineTo(32, 36);
    ctx.lineTo(32, 40);
    ctx.lineTo(0, 56);
    ctx.closePath();
    ctx.fill();
    // Top cap line
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 16.5);
    ctx.lineTo(32, 0.5);
    ctx.stroke();
  } else if (key === 'wall_right') {
    // Slopes down-right from (0, 0..40) to (32, 16..56) — sits along gy = 0 (slightly shaded vs left).
    ctx.fillStyle = '#efe3c6';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(32, 16);
    ctx.lineTo(32, 39);
    ctx.lineTo(0, 23);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#925e2e';
    ctx.beginPath();
    ctx.moveTo(0, 22);
    ctx.lineTo(32, 38);
    ctx.lineTo(32, 41);
    ctx.lineTo(0, 25);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#107a6f';
    ctx.beginPath();
    ctx.moveTo(0, 25);
    ctx.lineTo(32, 41);
    ctx.lineTo(32, 53);
    ctx.lineTo(0, 37);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#094f47';
    for (const bx of [8, 16, 24]) {
      const topY = 25 + bx * 0.5;
      ctx.fillRect(bx, Math.round(topY), 1, 11);
    }
    ctx.fillStyle = '#68401f';
    ctx.beginPath();
    ctx.moveTo(0, 36);
    ctx.lineTo(32, 52);
    ctx.lineTo(32, 56);
    ctx.lineTo(0, 40);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 0.5);
    ctx.lineTo(32, 16.5);
    ctx.stroke();
  } else {
    traceDiamond(ctx, HALF_W, 0);
    ctx.save();
    ctx.clip();
    if (key === 'wood_a' || key === 'wood_b') {
      ctx.fillStyle = key === 'wood_a' ? WOOD_A : WOOD_B;
      ctx.fillRect(0, 0, TILE_W, TILE_H);
      // Warm honey-oak diagonal plank seams along +gx
      ctx.strokeStyle = WOOD_SEAM;
      ctx.lineWidth = 1;
      for (let i = -1; i <= 2; i++) {
        const ox = HALF_W - i * 8;
        const oy = i * 4;
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(ox + 32, oy + 16);
        ctx.stroke();
      }
      ctx.strokeStyle = WOOD_LIGHT;
      ctx.beginPath();
      ctx.moveTo(HALF_W, 1);
      ctx.lineTo(HALF_W + 30, 16);
      ctx.stroke();
      // Subtle alternating board end joint
      ctx.fillStyle = WOOD_SEAM;
      const jx = key === 'wood_a' ? 26 : 38;
      const jy = key === 'wood_a' ? 14 : 18;
      ctx.fillRect(jx, jy, 4, 2);
      ctx.fillRect(jx + 10, jy - 6, 3, 1);
    } else if (key === 'grass') {
      ctx.fillStyle = variant % 2 === 0 ? GRASS_BASE : GRASS_ALT;
      ctx.fillRect(0, 0, TILE_W, TILE_H);
      ctx.fillStyle = GRASS_HI;
      ctx.fillRect(28, 12, 2, 1);
      ctx.fillRect(36, 18, 2, 1);
      if (variant === 1) {
        ctx.fillRect(22, 15, 1, 2);
        ctx.fillStyle = GRASS_SHADE;
        ctx.fillRect(23, 16, 2, 1);
      }
      ctx.fillStyle = GRASS_SHADE;
      ctx.fillRect(32, 22, 3, 1);
      ctx.fillRect(42, 14, 2, 1);
    } else if (key === 'sidewalk') {
      ctx.fillStyle = SIDEWALK_BASE;
      ctx.fillRect(0, 0, TILE_W, TILE_H);
      ctx.strokeStyle = SIDEWALK_SEAM;
      ctx.lineWidth = 1;
      traceDiamond(ctx, HALF_W, 0);
      ctx.stroke();
      ctx.fillStyle = '#f3ece0';
      ctx.fillRect(26, 12, 10, 2);
    } else if (key === 'road') {
      ctx.fillStyle = ROAD_BASE;
      ctx.fillRect(0, 0, TILE_W, TILE_H);
      ctx.fillStyle = ROAD_SPECK;
      ctx.fillRect(24, 14, 2, 1);
      ctx.fillRect(38, 18, 2, 1);
      ctx.fillRect(31, 9, 1, 1);
      ctx.fillRect(44, 13, 2, 1);
    }
    ctx.restore();
  }

  fallbackTileCache.set(cacheKey, canvas);
  return canvas;
}

export function drawIsoTile(
  ctx: CanvasRenderingContext2D,
  key: IsoTileKey,
  img: HTMLImageElement | null,
  drawX: number,
  drawY: number,
  variant = 0,
): void {
  const x = Math.round(drawX);
  const y = Math.round(drawY);
  if (img) {
    ctx.drawImage(img, x, y);
    return;
  }
  const fb = getFallbackTile(key, variant);
  if (fb) {
    ctx.drawImage(fb, x, y);
  }
}

/** Draw the front 2:1 dark-wood diorama foundation lip along `gx = w` and `gy = h`. */
export function drawDioramaSlab(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const west = gridToIso(0, h);
  const south = gridToIso(w, h);
  const east = gridToIso(w, 0);

  // Subtle drop shadow directly onto exterior grass
  ctx.fillStyle = 'rgba(42, 29, 21, 0.22)';
  ctx.beginPath();
  ctx.moveTo(west.x, west.y + SLAB_H);
  ctx.lineTo(south.x, south.y + SLAB_H);
  ctx.lineTo(east.x, east.y + SLAB_H);
  ctx.lineTo(east.x + 4, east.y + SLAB_H + 5);
  ctx.lineTo(south.x, south.y + SLAB_H + 6);
  ctx.lineTo(west.x - 4, west.y + SLAB_H + 5);
  ctx.closePath();
  ctx.fill();

  // Left-front slab face (along gy = h)
  ctx.fillStyle = '#8b5a2b';
  ctx.beginPath();
  ctx.moveTo(west.x, west.y);
  ctx.lineTo(south.x, south.y);
  ctx.lineTo(south.x, south.y + SLAB_H);
  ctx.lineTo(west.x, west.y + SLAB_H);
  ctx.closePath();
  ctx.fill();

  // Upper trim highlight
  ctx.fillStyle = '#b97e42';
  ctx.beginPath();
  ctx.moveTo(west.x, west.y);
  ctx.lineTo(south.x, south.y);
  ctx.lineTo(south.x, south.y + 3);
  ctx.lineTo(west.x, west.y + 3);
  ctx.closePath();
  ctx.fill();

  // Right-front slab face (along gx = w, slightly deeper wood shade)
  ctx.fillStyle = '#6c421e';
  ctx.beginPath();
  ctx.moveTo(south.x, south.y);
  ctx.lineTo(east.x, east.y);
  ctx.lineTo(east.x, east.y + SLAB_H);
  ctx.lineTo(south.x, south.y + SLAB_H);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#976331';
  ctx.beginPath();
  ctx.moveTo(south.x, south.y);
  ctx.lineTo(east.x, east.y);
  ctx.lineTo(east.x, east.y + 3);
  ctx.lineTo(south.x, south.y + 3);
  ctx.closePath();
  ctx.fill();

  // Crisp 1px warm ink outline + corner seam
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(west.x, west.y);
  ctx.lineTo(west.x, west.y + SLAB_H);
  ctx.lineTo(south.x, south.y + SLAB_H);
  ctx.lineTo(east.x, east.y + SLAB_H);
  ctx.lineTo(east.x, east.y);
  ctx.moveTo(south.x, south.y);
  ctx.lineTo(south.x, south.y + SLAB_H);
  ctx.stroke();
}

/** Draw crisp cutaway outer wall vertical end-caps and inner corner seam (preserving built-in wall top molding). */
export function drawWallTrim(ctx: CanvasRenderingContext2D, w: number, h: number, hasWallArt: boolean): void {
  const n = gridToIso(0, 0);
  const wCorner = gridToIso(0, h);
  const eCorner = gridToIso(w, 0);
  const capT = hasWallArt ? 3 : 5;

  if (!hasWallArt) {
    // Fallback wood top caps when procedural walls are displayed
    ctx.fillStyle = '#a87039';
    ctx.beginPath();
    ctx.moveTo(n.x, n.y - WALL_H);
    ctx.lineTo(wCorner.x, wCorner.y - WALL_H);
    ctx.lineTo(wCorner.x - capT * 2, wCorner.y - WALL_H - capT);
    ctx.lineTo(n.x, n.y - WALL_H - capT);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#be854b';
    ctx.beginPath();
    ctx.moveTo(n.x, n.y - WALL_H);
    ctx.lineTo(eCorner.x, eCorner.y - WALL_H);
    ctx.lineTo(eCorner.x + capT * 2, eCorner.y - WALL_H - capT);
    ctx.lineTo(n.x, n.y - WALL_H - capT);
    ctx.closePath();
    ctx.fill();
  }

  // Left outer cutaway vertical end-cap
  ctx.fillStyle = '#6c421e';
  ctx.beginPath();
  ctx.moveTo(wCorner.x - capT, wCorner.y - WALL_H - 1);
  ctx.lineTo(wCorner.x, wCorner.y - WALL_H);
  ctx.lineTo(wCorner.x, wCorner.y + SLAB_H);
  ctx.lineTo(wCorner.x - capT, wCorner.y + SLAB_H - 1);
  ctx.closePath();
  ctx.fill();

  // Right outer cutaway vertical end-cap
  ctx.fillStyle = '#5a3517';
  ctx.beginPath();
  ctx.moveTo(eCorner.x, eCorner.y - WALL_H);
  ctx.lineTo(eCorner.x + capT, eCorner.y - WALL_H - 1);
  ctx.lineTo(eCorner.x + capT, eCorner.y + SLAB_H - 1);
  ctx.lineTo(eCorner.x, eCorner.y + SLAB_H);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(wCorner.x - capT, wCorner.y + SLAB_H - 1);
  ctx.lineTo(wCorner.x - capT, wCorner.y - WALL_H - 1);
  ctx.lineTo(wCorner.x, wCorner.y - WALL_H);
  ctx.moveTo(eCorner.x, eCorner.y - WALL_H);
  ctx.lineTo(eCorner.x + capT, eCorner.y - WALL_H - 1);
  ctx.lineTo(eCorner.x + capT, eCorner.y + SLAB_H - 1);
  ctx.lineTo(eCorner.x, eCorner.y + SLAB_H);
  ctx.moveTo(wCorner.x - capT, wCorner.y + SLAB_H - 1);
  ctx.lineTo(wCorner.x, wCorner.y + SLAB_H);
  // Crisp inner corner crease where left & right back walls meet
  ctx.moveTo(n.x, n.y - WALL_H + 1);
  ctx.lineTo(n.x, n.y);
  ctx.stroke();
}

/** Draw an angled 2:1 rectangle lying flat on the left (`gx = 0`) or right (`gy = 0`) interior wall. */
function drawWallQuad(
  ctx: CanvasRenderingContext2D,
  side: 'left' | 'right',
  pos: number,
  span: number,
  bottomH: number,
  topH: number,
  fill: string,
  stroke?: string,
): void {
  const p0 = side === 'left' ? gridToIso(0, pos) : gridToIso(pos, 0);
  const p1 = side === 'left' ? gridToIso(0, pos + span) : gridToIso(pos + span, 0);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(p0.x, p0.y - topH);
  ctx.lineTo(p1.x, p1.y - topH);
  ctx.lineTo(p1.x, p1.y - bottomH);
  ctx.lineTo(p0.x, p0.y - bottomH);
  ctx.closePath();
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

/** Cast warm soft diagonal sunlight patches from right-wall windows onto the wooden studio floor. */
export function drawWindowSunbeams(ctx: CanvasRenderingContext2D, ornaments: readonly WallOrnament[], w: number, h: number): void {
  ctx.save();
  traceFootprint(ctx, 0, 0, w, h);
  ctx.clip();
  for (const item of ornaments) {
    if (item.kind !== 'window' || item.side !== 'right') continue;
    const a = gridToIso(item.pos - 0.38, 0);
    const b = gridToIso(item.pos + 0.56, 0);
    const c = gridToIso(item.pos + 0.56 - 0.65, Math.min(h, 2.35));
    const d = gridToIso(item.pos - 0.38 - 0.65, Math.min(h, 2.35));
    ctx.fillStyle = 'rgba(255, 246, 198, 0.24)';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(d.x, d.y);
    ctx.closePath();
    ctx.fill();

    // Subtle crisp mullion bar split
    const m0 = gridToIso(item.pos + 0.08, 0);
    const m1 = gridToIso(item.pos + 0.08 - 0.65, Math.min(h, 2.35));
    ctx.strokeStyle = 'rgba(218, 168, 92, 0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(m0.x, m0.y);
    ctx.lineTo(m1.x, m1.y);
    ctx.stroke();
  }
  ctx.restore();
}

/** Draw all angled wall-mounted ornaments (pass `doorsOnly` to draw doors after floor tiles so doormats stay visible). */
export function drawWallOrnaments(
  ctx: CanvasRenderingContext2D,
  ornaments: readonly WallOrnament[],
  getPropImg: (key: IsoPropKey) => HTMLImageElement | null,
  pass: 'wall' | 'door' = 'wall',
): void {
  for (const item of ornaments) {
    if (pass === 'wall' && item.kind === 'door') continue;
    if (pass === 'door' && item.kind !== 'door') continue;
    const { side, pos } = item;
    switch (item.kind) {
      case 'foam': {
        drawWallQuad(ctx, side, pos - 0.34, 0.68, 20, 34, '#3d3948', INK);
        for (let i = 0; i < 3; i++) {
          const s0 = pos - 0.28 + i * 0.2;
          drawWallQuad(ctx, side, s0, 0.12, 22, 32, '#575266');
        }
        break;
      }
      case 'window': {
        // Outer honey-wood frame (sits neatly between baseboard & built-in top molding)
        drawWallQuad(ctx, side, pos - 0.44, 1.08, 15, 35, '#8b5a2b', INK);
        // Bright sunny sky glass
        drawWallQuad(ctx, side, pos - 0.36, 0.92, 17, 33, '#9ee0ff');
        // Lower mango-green barangay treetop peek
        drawWallQuad(ctx, side, pos - 0.36, 0.92, 17, 22.5, '#6ec765');
        // Warm diagonal glass glint
        drawWallQuad(ctx, side, pos - 0.14, 0.18, 22.5, 32, '#fff9db');
        drawWallQuad(ctx, side, pos + 0.12, 0.08, 24.5, 32, '#fff9db');
        // Center mullion & horizontal jalousie slats
        drawWallQuad(ctx, side, pos + 0.06, 0.08, 17, 33, '#7b4f28');
        drawWallQuad(ctx, side, pos - 0.36, 0.92, 25, 26.5, '#7b4f28');
        // Inner sill highlight
        drawWallQuad(ctx, side, pos - 0.46, 1.12, 13.5, 15.5, '#c98e52', INK);
        break;
      }
      case 'poster_fliptop':
      case 'poster_dos': {
        const isDos = item.kind === 'poster_dos';
        drawWallQuad(ctx, side, pos - 0.28, 0.56, 18, 35, CREAM, INK);
        drawWallQuad(ctx, side, pos - 0.23, 0.46, 20, 33, isDos ? '#2b2434' : CORAL);
        drawWallQuad(ctx, side, pos - 0.16, 0.32, 27.5, 30.5, isDos ? GOLD : CREAM);
        drawWallQuad(ctx, side, pos - 0.14, 0.28, 22.5, 25, isDos ? TEAL : GOLD);
        break;
      }
      case 'corkboard': {
        const img = getPropImg('corkboard');
        const anchor = side === 'left' ? gridToIso(0, pos) : gridToIso(pos, 0);
        if (img) {
          drawIsoProp(ctx, 'corkboard', img, anchor.x, anchor.y - 16, side === 'left');
        } else {
          drawWallQuad(ctx, side, pos - 0.36, 0.72, 19, 34, '#8b5a2b', INK);
          drawWallQuad(ctx, side, pos - 0.3, 0.6, 21, 32, '#d49d5e');
          drawWallQuad(ctx, side, pos - 0.22, 0.16, 26, 30.5, CREAM);
          drawWallQuad(ctx, side, pos + 0.02, 0.18, 25, 29.5, GOLD);
          drawWallQuad(ctx, side, pos - 0.08, 0.16, 22, 24.5, '#8ce0d7');
        }
        break;
      }
      case 'door': {
        const img = getPropImg('door');
        const anchor = side === 'left' ? gridToIso(0, pos) : gridToIso(pos, 0);
        if (img) {
          drawIsoProp(ctx, 'door', img, anchor.x, anchor.y, side === 'left');
        } else {
          // Doormat tucked on floor inside entry
          drawWallQuad(ctx, side, pos - 0.34, 0.68, 1, 35, '#7b4f28', INK);
          drawWallQuad(ctx, side, pos - 0.26, 0.52, 2, 33, '#c88746');
          drawWallQuad(ctx, side, pos - 0.18, 0.36, 19, 30, '#a66a31', '#6c421e');
          drawWallQuad(ctx, side, pos - 0.18, 0.36, 5, 16, '#a66a31', '#6c421e');
          // Brass doorknob
          drawWallQuad(ctx, side, pos + 0.12, 0.08, 14, 17, GOLD, INK);
        }
        break;
      }
      case 'play_plaque': {
        const col = item.million ? GOLD : '#d9dfe6';
        const inner = item.million ? '#a86707' : '#8a95a3';
        drawWallQuad(ctx, side, pos - 0.24, 0.48, 21, 34, col, INK);
        drawWallQuad(ctx, side, pos - 0.1, 0.2, 25, 30, inner);
        drawWallQuad(ctx, side, pos - 0.04, 0.1, 26, 29, CREAM);
        break;
      }
      case 'trophy': {
        drawWallQuad(ctx, side, pos - 0.2, 0.4, 21, 35, '#3b281c', INK);
        drawWallQuad(ctx, side, pos - 0.12, 0.24, 29, 33, GOLD);
        drawWallQuad(ctx, side, pos - 0.05, 0.1, 24, 29, GOLD_DARK);
        drawWallQuad(ctx, side, pos - 0.12, 0.24, 22.5, 24, GOLD);
        break;
      }
    }
  }
}

/** Draw an isometric prop anchored so its ground pixel `(ax, ay)` lands at `(ix, iy)`. */
export function drawIsoProp(
  ctx: CanvasRenderingContext2D,
  key: IsoPropKey,
  img: HTMLImageElement | null,
  ix: number,
  iy: number,
  flipX = false,
): void {
  const spec = PROP_SPECS[key];
  const x = Math.round(ix);
  const y = Math.round(iy);

  if (img) {
    ctx.save();
    if (flipX) {
      ctx.translate(x, y);
      ctx.scale(-1, 1);
      ctx.drawImage(img, -spec.ax, -spec.ay);
    } else {
      ctx.drawImage(img, x - spec.ax, y - spec.ay);
    }
    ctx.restore();
    return;
  }

  // Crisp 2:1 pixel-art procedural fallback matching the sunny Pinoy-Kairosoft palette.
  ctx.save();
  ctx.translate(x, y);
  if (flipX) ctx.scale(-1, 1);

  switch (key) {
    case 'plant': {
      drawIsoBox(ctx, 0, -5, 5, 5, 8, '#d47448', '#b85a32', '#944323');
      // Lush monstera / santan canopy
      ctx.fillStyle = '#2f7a35';
      ctx.fillRect(-10, -24, 20, 12);
      ctx.fillStyle = '#49a84c';
      ctx.fillRect(-8, -28, 16, 12);
      ctx.fillRect(-12, -21, 7, 7);
      ctx.fillRect(5, -21, 7, 7);
      ctx.fillStyle = '#82db6e';
      ctx.fillRect(-5, -27, 6, 4);
      ctx.fillRect(3, -24, 4, 3);
      // Cute santan blossom dots
      ctx.fillStyle = CORAL;
      ctx.fillRect(-7, -23, 2, 2);
      ctx.fillRect(5, -26, 2, 2);
      ctx.fillStyle = GOLD;
      ctx.fillRect(0, -22, 2, 2);
      break;
    }
    case 'fan': {
      // Base + pole
      drawIsoBox(ctx, 0, -4, 4, 4, 2, '#d8e3e7', '#aebdc4', '#8b9ba3');
      ctx.fillStyle = '#73828a';
      ctx.fillRect(-1, -24, 3, 20);
      // Teal-blade fan cage
      ctx.fillStyle = INK;
      ctx.fillRect(-8, -36, 16, 14);
      ctx.fillStyle = '#d9f2ef';
      ctx.fillRect(-7, -35, 14, 12);
      ctx.fillStyle = TEAL;
      ctx.fillRect(-2, -34, 4, 4);
      ctx.fillRect(-6, -28, 4, 3);
      ctx.fillRect(2, -28, 4, 3);
      ctx.fillStyle = INK;
      ctx.fillRect(-1, -30, 2, 2);
      break;
    }
    case 'water_jug': {
      drawIsoBox(ctx, 0, -6, 6, 6, 13, CREAM, '#e3dbc8', '#cbc0aa');
      // Red/blue taps
      ctx.fillStyle = CORAL;
      ctx.fillRect(-3, -10, 2, 2);
      ctx.fillStyle = '#38a1db';
      ctx.fillRect(1, -10, 2, 2);
      // Classic translucent blue 5-gallon Pinoy mineral water jug
      drawIsoBox(ctx, 0, -19, 5, 5, 11, '#8ce0ff', '#4bb7eb', '#2f95c9');
      ctx.fillStyle = CREAM;
      ctx.fillRect(-2, -28, 3, 2);
      break;
    }
    case 'mini_fridge': {
      drawIsoBox(ctx, 0, -7, 7, 7, 18, CREAM, '#efe5ce', '#d5c7aa');
      ctx.strokeStyle = INK;
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.lineTo(14, -19);
      ctx.stroke();
      ctx.fillStyle = '#9aa8b0';
      ctx.fillRect(3, -16, 2, 5);
      ctx.fillStyle = CORAL;
      ctx.fillRect(8, -22, 2, 2);
      ctx.fillStyle = TEAL;
      ctx.fillRect(10, -14, 2, 2);
      break;
    }
    case 'boxes': {
      drawIsoBox(ctx, -2, -7, 7, 6, 10, '#e3b273', '#c89251', '#a9753a');
      drawIsoBox(ctx, 4, -15, 5, 5, 8, '#ecc084', '#d19b58', '#b17c3e');
      ctx.fillStyle = '#f8e6c2';
      ctx.fillRect(-6, -13, 6, 2);
      ctx.fillRect(1, -20, 4, 2);
      break;
    }
    case 'vinyl_rack': {
      drawIsoBox(ctx, 0, -7, 9, 5, 16, '#b87d44', '#8f5c2d', '#6e431e');
      // Colorful LP spines
      const colors = [CORAL, GOLD, TEAL, '#38a1db', CREAM, '#5ab858'];
      for (let i = 0; i < colors.length; i++) {
        ctx.fillStyle = colors[i]!;
        ctx.fillRect(-8 + i * 2, -16 - Math.floor(i / 2), 2, 9);
      }
      break;
    }
    case 'sofa': {
      drawIsoBox(ctx, 0, -9, 13, 7, 8, '#f06464', CORAL, CORAL_DARK);
      drawIsoBox(ctx, -4, -17, 13, 3, 9, '#ff7d7d', '#e64545', CORAL_DARK);
      drawIsoBox(ctx, -10, -13, 3, 7, 11, '#f06464', CORAL, CORAL_DARK);
      drawIsoBox(ctx, 11, -3, 3, 7, 11, '#f06464', CORAL, CORAL_DARK);
      // Cream cushion pillow
      drawIsoBox(ctx, 2, -16, 3, 3, 3, CREAM, '#e9dfc9', '#cfc2a7');
      break;
    }
    case 'tricycle': {
      // Iconic jeepney-teal Pinoy motorized tricycle angled along +gx (SE)!
      // Sidecar body
      drawIsoBox(ctx, -2, -14, 11, 8, 12, '#35bfb0', TEAL, TEAL_DARK);
      // Canopy roof
      drawIsoBox(ctx, -2, -26, 12, 9, 3, GOLD, '#e09d19', GOLD_DARK);
      // Windshield
      ctx.fillStyle = '#c8f2ff';
      ctx.beginPath();
      ctx.moveTo(4, -22);
      ctx.lineTo(14, -17);
      ctx.lineTo(14, -11);
      ctx.lineTo(4, -16);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.stroke();
      // Coral accent stripe
      ctx.fillStyle = CORAL;
      ctx.fillRect(-10, -13, 14, 3);
      // Motorcycle nose & headlight
      drawIsoBox(ctx, 13, -8, 6, 4, 8, CORAL, CORAL_DARK, '#751a1a');
      ctx.fillStyle = '#fff9c4';
      ctx.fillRect(19, -10, 4, 3);
      // Wheels
      ctx.fillStyle = INK;
      ctx.fillRect(-12, -7, 7, 6);
      ctx.fillRect(2, -1, 7, 6);
      ctx.fillRect(15, -5, 6, 5);
      ctx.fillStyle = '#cfd8dc';
      ctx.fillRect(-10, -5, 3, 2);
      ctx.fillRect(4, 1, 3, 2);
      ctx.fillRect(17, -3, 2, 2);
      break;
    }
    default:
      break;
  }

  ctx.restore();
}

/** Draw an isometric training station sprite, or a crisp 2:1 procedural fallback if still loading. */
export function drawIsoStation(
  ctx: CanvasRenderingContext2D,
  type: StationType,
  img: HTMLImageElement | null,
  drawX: number,
  drawY: number,
  spriteW: number,
  spriteH: number,
): void {
  const x = Math.round(drawX);
  const y = Math.round(drawY);
  if (img) {
    ctx.drawImage(img, x, y, spriteW, spriteH);
    return;
  }

  ctx.save();
  ctx.translate(x, y);
  switch (type) {
    case 'writing_desk': {
      // 96x64 (2x1 footprint: north vertex at (32, 16))
      drawIsoBox(ctx, 32, 24, 24, 10, 14, '#c78c4e', '#9c6633', '#784b22');
      // Open rhyme notebook
      drawIsoBox(ctx, 46, 17, 7, 5, 2, CREAM, '#e5dcc6', '#cbbfa6');
      // Teal desk lamp
      ctx.fillStyle = '#5c6670';
      ctx.fillRect(30, 8, 2, 10);
      drawIsoBox(ctx, 32, 6, 4, 3, 4, TEAL, TEAL_DARK, '#0a4a43');
      // Stack of rhyme books
      drawIsoBox(ctx, 64, 26, 5, 4, 5, CORAL, CORAL_DARK, '#751a1a');
      drawIsoBox(ctx, 64, 21, 4, 3, 3, GOLD, GOLD_DARK, '#945d05');
      // Monobloc stool in front
      drawIsoBox(ctx, 36, 42, 6, 6, 9, CREAM, '#d9d2c5', '#bab2a3');
      break;
    }
    case 'beat_station': {
      // 96x64 (2x1)
      drawIsoBox(ctx, 32, 24, 24, 10, 15, '#595061', '#3f3847', '#2c2633');
      // MPC & glowing pads
      drawIsoBox(ctx, 38, 13, 8, 5, 3, '#e2ddd4', '#b8b1a6', '#948d82');
      ctx.fillStyle = GOLD;
      ctx.fillRect(38, 12, 2, 2);
      ctx.fillStyle = TEAL;
      ctx.fillRect(42, 13, 2, 2);
      ctx.fillStyle = CORAL;
      ctx.fillRect(40, 15, 2, 2);
      // Turntable
      drawIsoBox(ctx, 56, 22, 8, 5, 3, '#2d2733', '#1e1a24', INK);
      ctx.fillStyle = CORAL;
      ctx.fillRect(58, 22, 3, 2);
      // Dual yellow-cone studio monitors
      drawIsoBox(ctx, 28, 7, 4, 4, 9, '#322c38', '#221e26', INK);
      ctx.fillStyle = GOLD;
      ctx.fillRect(28, 3, 3, 3);
      drawIsoBox(ctx, 68, 27, 4, 4, 9, '#322c38', '#221e26', INK);
      ctx.fillStyle = GOLD;
      ctx.fillRect(68, 23, 3, 3);
      // Vinyl crate
      drawIsoBox(ctx, 42, 43, 6, 5, 7, CORAL, CORAL_DARK, '#7a1c1c');
      break;
    }
    case 'video_lab': {
      // 96x64 (2x1)
      drawIsoBox(ctx, 32, 24, 24, 10, 14, '#7a5230', '#5c3c22', '#422916');
      // Dual timeline monitors
      drawIsoBox(ctx, 42, 12, 9, 2, 11, '#2d2b38', '#1d1b24', INK);
      ctx.fillStyle = '#38a1db';
      ctx.fillRect(44, 6, 10, 7);
      ctx.fillStyle = CORAL;
      ctx.fillRect(45, 10, 8, 2);
      drawIsoBox(ctx, 62, 22, 7, 2, 10, '#2d2b38', '#1d1b24', INK);
      ctx.fillStyle = TEAL;
      ctx.fillRect(63, 17, 7, 6);
      // Tripod ring light
      ctx.fillStyle = '#73828a';
      ctx.fillRect(24, 16, 2, 24);
      ctx.fillStyle = CREAM;
      ctx.fillRect(19, 6, 12, 11);
      ctx.strokeStyle = INK;
      ctx.strokeRect(19.5, 6.5, 11, 10);
      ctx.fillStyle = '#3a3442';
      ctx.fillRect(22, 9, 6, 5);
      break;
    }
    case 'heavy_bag': {
      // 96x80 (1x2 footprint: north vertex at (64, 32))
      // Floor gym mat
      drawIsoBox(ctx, 60, 42, 10, 22, 2, '#3d4f5f', '#2b3845', '#1d2730');
      // Steel L-stand
      ctx.fillStyle = '#4c5761';
      ctx.fillRect(60, 14, 5, 36);
      ctx.fillRect(40, 14, 25, 5);
      ctx.strokeStyle = INK;
      ctx.strokeRect(60.5, 14.5, 4, 35);
      ctx.strokeRect(40.5, 14.5, 24, 4);
      // Chain & crimson leather punching bag
      ctx.fillStyle = '#cfd8dc';
      ctx.fillRect(44, 19, 2, 6);
      drawIsoBox(ctx, 45, 50, 7, 7, 25, '#f05a5a', CORAL, CORAL_DARK);
      ctx.fillStyle = CREAM;
      ctx.fillRect(36, 33, 18, 4);
      // Teal water bottle
      drawIsoBox(ctx, 30, 62, 3, 3, 7, '#64dfd2', TEAL, TEAL_DARK);
      break;
    }
    case 'vocal_booth': {
      // 128x96 (2x2 footprint: north vertex at (64, 32))
      // Cutaway floor slab
      drawIsoBox(ctx, 64, 36, 26, 26, 4, '#5a4e63', '#3e3547', '#2b2433');
      // Left & right acoustic cutaway walls
      drawIsoBox(ctx, 64, 36, 4, 26, 46, '#b87d44', TEAL, TEAL_DARK);
      drawIsoBox(ctx, 64, 36, 26, 4, 46, '#c78c4e', TEAL, '#0c5c53');
      // Angled window glass on right wall
      ctx.fillStyle = '#9fe2ff';
      ctx.beginPath();
      ctx.moveTo(76, 12);
      ctx.lineTo(100, 24);
      ctx.lineTo(100, 38);
      ctx.lineTo(76, 26);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.stroke();
      // ON AIR box
      drawIsoBox(ctx, 66, -10, 6, 4, 6, CORAL, CORAL_DARK, '#751a1a');
      // Condenser mic stand inside
      ctx.fillStyle = '#323842';
      ctx.fillRect(63, 30, 2, 28);
      ctx.fillStyle = GOLD;
      ctx.fillRect(61, 25, 6, 6);
      break;
    }
    case 'cypher_corner': {
      // 128x96 (2x2 footprint: north vertex at (64, 32))
      // Cozy woven red-and-gold banig rug
      drawIsoBox(ctx, 64, 38, 25, 25, 2, CORAL, CORAL_DARK, '#7d1e1e');
      drawIsoBox(ctx, 64, 42, 20, 20, 1, GOLD, GOLD_DARK, GOLD_DARK, false);
      drawIsoBox(ctx, 64, 46, 15, 15, 1, '#c93838', '#a32828', '#a32828', false);
      // Human-scale boombox on teal milk crate at back corner
      drawIsoBox(ctx, 62, 42, 8, 7, 10, '#2bb3a4', TEAL, TEAL_DARK);
      drawIsoBox(ctx, 62, 32, 9, 6, 11, '#585261', '#3f3a47', '#292530');
      ctx.fillStyle = GOLD;
      ctx.fillRect(54, 30, 5, 5);
      ctx.fillRect(66, 32, 5, 5);
      ctx.fillStyle = INK;
      ctx.fillRect(56, 32, 2, 2);
      ctx.fillRect(68, 34, 2, 2);
      // Portable standing mic
      ctx.fillStyle = '#323842';
      ctx.fillRect(88, 30, 2, 26);
      ctx.fillStyle = GOLD;
      ctx.fillRect(87, 27, 4, 4);
      // Cozy floor cushions
      drawIsoBox(ctx, 36, 58, 6, 6, 5, TEAL, TEAL_DARK, '#0a4a43');
      drawIsoBox(ctx, 88, 62, 6, 6, 5, '#38a1db', '#237eb0', '#165a80');
      break;
    }
  }
  ctx.restore();
}

/** Subtle animated Kairosoft glow, pulsing LEDs, floating notes, and upgrade stars over stations. */
export function drawStationOverlay(
  ctx: CanvasRenderingContext2D,
  type: StationType,
  level: number,
  active: boolean,
  drawX: number,
  drawY: number,
  spriteW: number,
  spriteH: number,
  timeMs: number,
  motionAllowed: boolean,
): void {
  const pulse = motionAllowed ? Math.floor(timeMs / 320) % 2 : 0;
  const floatY = motionAllowed ? Math.round(Math.sin(timeMs / 280) * 3) : 0;
  const x = Math.round(drawX);
  const y = Math.round(drawY);

  if (active) {
    ctx.save();
    switch (type) {
      case 'writing_desk': {
        // Warm soft glow beneath the teal desk lamp on the right side
        ctx.fillStyle = pulse ? 'rgba(255, 228, 128, 0.34)' : 'rgba(255, 206, 86, 0.2)';
        ctx.fillRect(x + 62, y + 21, 14, 10);
        break;
      }
      case 'vocal_booth': {
        // Pulsing red ON AIR sign glow on the angled upper-right booth wall
        ctx.fillStyle = pulse ? 'rgba(255, 92, 92, 0.42)' : 'rgba(184, 37, 37, 0.22)';
        ctx.beginPath();
        ctx.moveTo(x + 73, y + 18);
        ctx.lineTo(x + 90, y + 26);
        ctx.lineTo(x + 90, y + 32);
        ctx.lineTo(x + 73, y + 24);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'beat_station': {
        // Subtle glowing MPC drum pad shimmer
        ctx.fillStyle = pulse ? 'rgba(100, 240, 224, 0.34)' : 'rgba(255, 190, 46, 0.28)';
        ctx.fillRect(x + 36, y + 18, 12, 6);
        break;
      }
      case 'video_lab': {
        // Soft ring-light & dual monitor pulse on the right side
        ctx.fillStyle = pulse ? 'rgba(255, 250, 214, 0.38)' : 'rgba(130, 226, 255, 0.2)';
        ctx.fillRect(x + 69, y + 14, 14, 14);
        ctx.fillStyle = pulse ? 'rgba(100, 240, 224, 0.28)' : 'rgba(56, 161, 219, 0.16)';
        ctx.fillRect(x + 41, y + 11, 12, 8);
        ctx.fillRect(x + 56, y + 19, 11, 8);
        break;
      }
      case 'cypher_corner': {
        // Floating pixel note rising above the boombox/mic
        const nx = x + 78 + (pulse ? 2 : 0);
        const ny = y + 16 + floatY;
        ctx.fillStyle = INK;
        ctx.fillRect(nx - 1, ny - 1, 7, 8);
        ctx.fillStyle = pulse ? GOLD : TEAL;
        ctx.fillRect(nx + 1, ny, 2, 5);
        ctx.fillRect(nx, ny + 4, 2, 2);
        ctx.fillRect(nx + 1, ny, 4, 1);
        break;
      }
      case 'heavy_bag': {
        if (pulse) {
          ctx.fillStyle = '#fff9db';
          ctx.fillRect(x + 54, y + 34, 4, 2);
          ctx.fillStyle = GOLD;
          ctx.fillRect(x + 56, y + 30, 3, 2);
          ctx.fillRect(x + 55, y + 38, 3, 2);
        }
        break;
      }
    }

    // Floating musical pixel note above active beat / vocal stations
    if (type === 'beat_station' || type === 'vocal_booth') {
      const nx = x + Math.round(spriteW * (type === 'beat_station' ? 0.68 : 0.48));
      const ny = y + 4 + floatY;
      ctx.fillStyle = INK;
      ctx.fillRect(nx - 1, ny - 1, 7, 8);
      ctx.fillStyle = pulse ? '#6df2e4' : GOLD;
      ctx.fillRect(nx + 1, ny, 2, 5);
      ctx.fillRect(nx, ny + 4, 2, 2);
      ctx.fillRect(nx + 1, ny, 4, 1);
    }
    ctx.restore();
  }

  // Crisp tiny golden upgrade stars for Lv.2+
  if (level > 1) {
    const stars = Math.min(4, level - 1);
    const startX = x + Math.round((spriteW - stars * 6) / 2);
    const sy = y + spriteH - 7;
    for (let i = 0; i < stars; i++) {
      const sx = startX + i * 6;
      ctx.fillStyle = INK;
      ctx.fillRect(sx - 1, sy, 5, 3);
      ctx.fillRect(sx, sy - 1, 3, 5);
      ctx.fillStyle = GOLD;
      ctx.fillRect(sx, sy, 3, 3);
      ctx.fillStyle = '#fff7cc';
      ctx.fillRect(sx + 1, sy, 1, 1);
    }
  }
}

/** Draw swaying pixel grass tufts & tiny santan flowers on exterior barangay turf. */
export function drawGrassTuft(
  ctx: CanvasRenderingContext2D,
  nx: number,
  ny: number,
  seed: number,
  swayPx: number,
): void {
  const x = Math.round(nx) + ((seed * 7) % 18) - 9;
  const y = Math.round(ny) + 12 + ((seed * 5) % 8);
  ctx.fillStyle = GRASS_SHADE;
  ctx.fillRect(x, y, 5, 2);
  ctx.fillStyle = GRASS_HI;
  ctx.fillRect(x + swayPx, y - 3, 1, 3);
  ctx.fillRect(x + 2 + swayPx, y - 4, 1, 4);
  ctx.fillRect(x + 4, y - 2, 1, 2);
  if (seed % 7 === 0) {
    ctx.fillStyle = seed % 14 === 0 ? GOLD : '#ff6b6b';
    ctx.fillRect(x + 2 + swayPx, y - 5, 2, 2);
  }
}

/** Draw warm sunny sky gradient and gentle drifting pixel clouds across the viewport background. */
export function drawSkyAndClouds(
  ctx: CanvasRenderingContext2D,
  vw: number,
  vh: number,
  timeMs: number,
  motionAllowed: boolean,
): void {
  // Keep top seamless against `.game-shell`'s sky gradient under the transparent floating HUD,
  // while adding a gentle warm horizon tint and drifting pixel clouds.
  ctx.clearRect(0, 0, vw, vh);
  const grad = ctx.createLinearGradient(0, 0, 0, vh);
  grad.addColorStop(0, 'rgba(138, 211, 245, 0)');
  grad.addColorStop(0.6, 'rgba(203, 238, 255, 0.25)');
  grad.addColorStop(1, 'rgba(216, 243, 255, 0.55)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, vw, vh);

  const drift = motionAllowed ? (timeMs / 1000) * 6 : 0;
  const clouds = [
    { x: 40, y: 26, s: 2, speed: 0.7 },
    { x: 240, y: 54, s: 1.5, speed: 0.5 },
    { x: 470, y: 22, s: 2.2, speed: 0.9 },
    { x: 760, y: 48, s: 1.8, speed: 0.6 },
    { x: 1020, y: 28, s: 2, speed: 0.8 },
  ];
  const span = Math.max(vw + 220, 1300);

  for (const c of clouds) {
    const cx = Math.round(((c.x + drift * c.speed) % span) - 100);
    const cy = c.y;
    const s = c.s;
    ctx.fillStyle = 'rgba(255, 253, 245, 0.88)';
    ctx.fillRect(cx, cy + 4 * s, 32 * s, 8 * s);
    ctx.fillRect(cx + 6 * s, cy, 18 * s, 6 * s);
    ctx.fillRect(cx + 12 * s, cy - 4 * s, 10 * s, 4 * s);
    ctx.fillStyle = 'rgba(182, 226, 248, 0.6)';
    ctx.fillRect(cx + 2 * s, cy + 10 * s, 28 * s, 2 * s);
  }
}

export interface FloatingChip {
  id: string;
  text: string;
  /** World-space isometric origin. */
  wx: number;
  wy: number;
  bg: string;
  fg: string;
  createdAt: number;
  delayMs: number;
  durationMs: number;
}

/** Draw colorful crisp Kairosoft pixel-outlined rising feedback chips in screen space. */
export function drawFloatingChip(
  ctx: CanvasRenderingContext2D,
  chip: FloatingChip,
  sx: number,
  sy: number,
  nowMs: number,
  motionAllowed: boolean,
): boolean {
  const elapsed = nowMs - chip.createdAt - chip.delayMs;
  if (elapsed < 0) return true;
  if (elapsed >= chip.durationMs) return false;

  const progress = elapsed / chip.durationMs;
  const rise = motionAllowed ? Math.round(progress * 38) : 14;
  const pop = motionAllowed && progress < 0.14 ? 0.8 + (progress / 0.14) * 0.25 : 1;
  const alpha = progress > 0.72 ? Math.max(0, 1 - (progress - 0.72) / 0.28) : 1;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(Math.round(sx), Math.round(sy - rise));
  ctx.scale(pop, pop);
  ctx.font = '700 12px "Atkinson Hyperlegible Next Variable", "Atkinson Hyperlegible Next", ui-sans-serif, sans-serif';
  const metrics = ctx.measureText(chip.text);
  const padX = 6;
  const bw = Math.ceil(metrics.width) + padX * 2;
  const bh = 20;
  const bx = -Math.round(bw / 2);
  const by = -Math.round(bh / 2);

  // Drop step + dark-chocolate outline
  ctx.fillStyle = INK;
  ctx.fillRect(bx, by + 2, bw, bh);
  ctx.fillRect(bx - 1, by, bw + 2, bh);
  ctx.fillRect(bx, by - 1, bw, bh + 2);
  // Jewel fill + glossy top highlight
  ctx.fillStyle = chip.bg;
  ctx.fillRect(bx + 1, by + 1, bw - 2, bh - 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.fillRect(bx + 1, by + 1, bw - 2, 2);

  ctx.fillStyle = chip.fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(chip.text, 0, 1);
  ctx.restore();
  return true;
}

/** Draw dashed sunny-yellow center stripe along a road tile edge (`alongX` or `alongY`). */
export function drawRoadDash(ctx: CanvasRenderingContext2D, nx: number, ny: number, along: 'x' | 'y'): void {
  ctx.strokeStyle = '#f8d568';
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (along === 'x') {
    ctx.moveTo(nx - 10, ny + HALF_H - 5);
    ctx.lineTo(nx + 4, ny + HALF_H + 2);
  } else {
    ctx.moveTo(nx + 10, ny + HALF_H - 5);
    ctx.lineTo(nx - 4, ny + HALF_H + 2);
  }
  ctx.stroke();
}

export { HALF_H, HALF_W, WALL_H };

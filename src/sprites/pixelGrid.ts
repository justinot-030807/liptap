import { OUTLINE_COLOR } from '@/assets/palettes';

/** 2D pixel color buffer where `null` is transparent. */
export type PixelGrid = (string | null)[][];

const MAX_CACHE_ENTRIES = 600;
type SpriteCanvas = OffscreenCanvas | HTMLCanvasElement;
const canvasCache = new Map<string, SpriteCanvas>();

export function createGrid(width: number, height: number): PixelGrid {
  return Array.from({ length: height }, () => Array<string | null>(width).fill(null));
}

export function cloneGrid(grid: PixelGrid): PixelGrid {
  return grid.map((row) => row.slice());
}

export function setPx(grid: PixelGrid, x: number, y: number, color: string | null): void {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (iy < 0 || iy >= grid.length) return;
  const row = grid[iy];
  if (!row || ix < 0 || ix >= row.length) return;
  row[ix] = color;
}

export function getPx(grid: PixelGrid, x: number, y: number): string | null {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (iy < 0 || iy >= grid.length) return null;
  const row = grid[iy];
  if (!row || ix < 0 || ix >= row.length) return null;
  return row[ix] ?? null;
}

export function fillRect(
  grid: PixelGrid,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string | null,
): void {
  for (let py = y; py < y + h; py++) {
    for (let px = x; px < x + w; px++) {
      setPx(grid, px, py, color);
    }
  }
}

export function drawHLine(grid: PixelGrid, x: number, y: number, len: number, color: string | null): void {
  fillRect(grid, x, y, len, 1, color);
}

export function drawVLine(grid: PixelGrid, x: number, y: number, len: number, color: string | null): void {
  fillRect(grid, x, y, 1, len, color);
}

export function blitGrid(dest: PixelGrid, src: PixelGrid, dx = 0, dy = 0): void {
  for (let sy = 0; sy < src.length; sy++) {
    const row = src[sy];
    if (!row) continue;
    for (let sx = 0; sx < row.length; sx++) {
      const col = row[sx];
      if (col !== null) {
        setPx(dest, dx + sx, dy + sy, col);
      }
    }
  }
}

export function flipGridX(grid: PixelGrid): PixelGrid {
  return grid.map((row) => row.slice().reverse());
}

/**
 * Add a 1px dark outline around every opaque pixel in `grid` (4-cardinal neighbors)
 * without overwriting already-opaque pixels.
 */
export function applyOutline(grid: PixelGrid, outlineColor = OUTLINE_COLOR): PixelGrid {
  const h = grid.length;
  const w = grid[0]?.length ?? 0;
  const out = cloneGrid(grid);
  const dirs = [
    [0, -1],
    [0, 1],
    [-1, 0],
    [1, 0],
  ] as const;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (grid[y]?.[x] === null) continue;
      for (const [dx, dy] of dirs) {
        const nx = x + dx;
        const ny = y + dy;
        if (ny >= 0 && ny < h && nx >= 0 && nx < w && grid[ny]?.[nx] === null) {
          out[ny]![nx] = outlineColor;
        }
      }
    }
  }
  return out;
}

/** Render a PixelGrid onto an offscreen canvas at 1:1 logical resolution (cached). */
export function getCachedOffscreenCanvas(grid: PixelGrid, cacheKey: string): SpriteCanvas | null {
  if (typeof document === 'undefined') return null;

  const existing = canvasCache.get(cacheKey);
  if (existing) return existing;

  const h = grid.length;
  const w = grid[0]?.length ?? 0;
  let off: SpriteCanvas = typeof OffscreenCanvas === 'undefined'
    ? document.createElement('canvas')
    : new OffscreenCanvas(w, h);
  off.width = w;
  off.height = h;
  // The atlas entries are tiny and painted once. A software buffer avoids a GPU surface per frame.
  let ctx = off.getContext('2d', { willReadFrequently: true });
  if (!ctx && !(off instanceof HTMLCanvasElement)) {
    off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    ctx = off.getContext('2d', { willReadFrequently: true });
  }
  if (!ctx) return null;

  ctx.imageSmoothingEnabled = false;
  for (let y = 0; y < h; y++) {
    const row = grid[y];
    if (!row) continue;
    for (let x = 0; x < w; x++) {
      const color = row[x];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }

  if (canvasCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = canvasCache.keys().next().value;
    if (oldestKey !== undefined) {
      canvasCache.delete(oldestKey);
    }
  }
  canvasCache.set(cacheKey, off);
  return off;
}

/** Paint a PixelGrid onto a target 2D context with crisp nearest-neighbor scaling. */
export function paintGridToContext(
  ctx: CanvasRenderingContext2D,
  grid: PixelGrid,
  scale: number,
  cacheKey: string,
  flipX = false,
): void {
  const h = grid.length;
  const w = grid[0]?.length ?? 0;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, w * scale, h * scale);

  const off = getCachedOffscreenCanvas(grid, cacheKey);
  if (!off) return;

  ctx.save();
  if (flipX) {
    ctx.translate(w * scale, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(off, 0, 0, w * scale, h * scale);
  ctx.restore();
}

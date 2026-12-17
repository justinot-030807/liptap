import type { GridPoint } from '@/types/game';
import { tileKey } from './isoMath';

const CARDINAL_DIRS: readonly [number, number][] = [
  [1, 0],  // SE
  [0, 1],  // SW
  [-1, 0], // NW
  [0, -1], // NE
];

interface RngLike {
  int(min: number, max: number): number;
}

/**
 * Compact 4-directional A* pathfinder on the studio grid (grid is at most 14x9 = 126 tiles).
 * Returns the ordered sequence of tiles to step into (excluding `start`), or `[]` if unreachable.
 */
export function findIsoPath(
  start: GridPoint,
  goal: GridPoint,
  w: number,
  h: number,
  blocked: ReadonlySet<string>,
): GridPoint[] {
  if (w <= 0 || h <= 0) return [];
  if (start.x === goal.x && start.y === goal.y) return [];
  if (goal.x < 0 || goal.y < 0 || goal.x >= w || goal.y >= h) return [];
  if (blocked.has(tileKey(goal.x, goal.y))) return [];

  const total = w * h;
  const toIdx = (x: number, y: number) => y * w + x;
  const startIdx = toIdx(start.x, start.y);
  const goalIdx = toIdx(goal.x, goal.y);

  const gScore = new Float32Array(total).fill(Infinity);
  const fScore = new Float32Array(total).fill(Infinity);
  const cameFrom = new Int32Array(total).fill(-1);
  const inOpen = new Uint8Array(total);
  const closed = new Uint8Array(total);
  const open: number[] = [];

  const heuristic = (x: number, y: number) => Math.abs(x - goal.x) + Math.abs(y - goal.y);

  gScore[startIdx] = 0;
  fScore[startIdx] = heuristic(start.x, start.y);
  open.push(startIdx);
  inOpen[startIdx] = 1;

  while (open.length > 0) {
    let bestPos = 0;
    let current = open[0]!;
    let bestF = fScore[current]!;
    for (let i = 1; i < open.length; i++) {
      const candidate = open[i]!;
      const cf = fScore[candidate]!;
      if (cf < bestF) {
        bestF = cf;
        current = candidate;
        bestPos = i;
      }
    }

    if (current === goalIdx) {
      const path: GridPoint[] = [];
      let trace = current;
      while (trace !== -1 && trace !== startIdx) {
        path.push({ x: trace % w, y: Math.floor(trace / w) });
        trace = cameFrom[trace]!;
      }
      path.reverse();
      return path;
    }

    open.splice(bestPos, 1);
    inOpen[current] = 0;
    closed[current] = 1;

    const cx = current % w;
    const cy = Math.floor(current / w);
    const nextG = gScore[current]! + 1;

    for (const [dx, dy] of CARDINAL_DIRS) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const nIdx = toIdx(nx, ny);
      if (closed[nIdx]) continue;
      if (blocked.has(tileKey(nx, ny))) continue;

      if (nextG < gScore[nIdx]!) {
        cameFrom[nIdx] = current;
        gScore[nIdx] = nextG;
        fScore[nIdx] = nextG + heuristic(nx, ny);
        if (!inOpen[nIdx]) {
          open.push(nIdx);
          inOpen[nIdx] = 1;
        }
      }
    }
  }

  return [];
}

/**
 * Pick a walkable destination tile for an idle MC or hired staff member,
 * preferring spots at least 2 tiles away and not currently reserved by another walker.
 */
export function pickWanderGoal(
  current: GridPoint,
  openTiles: readonly GridPoint[],
  rng: RngLike,
  reserved?: ReadonlySet<string>,
): GridPoint | null {
  if (openTiles.length <= 1) return null;

  const farUnreserved: GridPoint[] = [];
  const anyUnreserved: GridPoint[] = [];
  const other: GridPoint[] = [];

  for (const tile of openTiles) {
    if (tile.x === current.x && tile.y === current.y) continue;
    const dist = Math.abs(tile.x - current.x) + Math.abs(tile.y - current.y);
    const taken = reserved?.has(tileKey(tile.x, tile.y)) ?? false;
    other.push(tile);
    if (!taken) {
      anyUnreserved.push(tile);
      if (dist >= 2 && dist <= 7) farUnreserved.push(tile);
    }
  }

  const pool = farUnreserved.length > 0 ? farUnreserved : anyUnreserved.length > 0 ? anyUnreserved : other;
  if (pool.length === 0) return null;
  return pool[rng.int(0, pool.length - 1)]!;
}

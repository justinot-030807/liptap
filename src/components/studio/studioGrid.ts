import type { Footprint, GridPoint, StudioStation } from '@/types/game';
import { STATION_DEFS } from '@/data';

/** Check whether a station footprint fits in the studio grid without overlapping existing stations. */
export function canPlaceAt(
  gridSize: Footprint,
  stations: StudioStation[],
  footprint: Footprint,
  pos: GridPoint,
  ignoreStationId?: string,
): boolean {
  if (pos.x < 0 || pos.y < 0) return false;
  if (pos.x + footprint.w > gridSize.w || pos.y + footprint.h > gridSize.h) return false;

  for (const st of stations) {
    if (ignoreStationId && st.id === ignoreStationId) continue;
    const stFoot = STATION_DEFS[st.type].footprint;
    const overlapX = pos.x < st.position.x + stFoot.w && pos.x + footprint.w > st.position.x;
    const overlapY = pos.y < st.position.y + stFoot.h && pos.y + footprint.h > st.position.y;
    if (overlapX && overlapY) return false;
  }
  return true;
}

/** Find the first valid top-left coordinate for a footprint, or null if full. */
export function findFirstOpenSpot(
  gridSize: Footprint,
  stations: StudioStation[],
  footprint: Footprint,
  ignoreStationId?: string,
): GridPoint | null {
  for (let y = 0; y <= gridSize.h - footprint.h; y++) {
    for (let x = 0; x <= gridSize.w - footprint.w; x++) {
      if (canPlaceAt(gridSize, stations, footprint, { x, y }, ignoreStationId)) {
        return { x, y };
      }
    }
  }
  return null;
}

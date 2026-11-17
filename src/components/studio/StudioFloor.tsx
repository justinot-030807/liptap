import { useMemo, useState } from 'react';
import { Move, Plus, Sparkles } from 'lucide-react';
import { getMcById } from '@/engine';
import { DRILLS_BY_ID, STATION_DEFS, STUDIO_TIERS } from '@/data';
import { createRng } from '@/lib/rng';
import { EmoteSprite, McSprite, StationSprite } from '@/sprites';
import type { EmoteKind } from '@/types/media';
import type { GameState, GridPoint, StationType, StudioStation } from '@/types/game';
import { Badge, Progress } from '@/components/ui';
import { canPlaceAt } from './studioGrid';

const STATION_EMOTES: Record<StationType, EmoteKind> = {
  writing_desk: 'idea',
  vocal_booth: 'music',
  cypher_corner: 'bars',
  heavy_bag: 'anger',
  video_lab: 'star',
  beat_station: 'music',
};

export interface StudioFloorProps {
  state: GameState;
  selectedStationId: string | null;
  pendingBuildType: StationType | null;
  movingStationId: string | null;
  onSelectStation: (stationId: string) => void;
  onClickEmptyTile: (pos: GridPoint) => void;
}

export function StudioFloor({
  state,
  selectedStationId,
  pendingBuildType,
  movingStationId,
  onSelectStation,
  onClickEmptyTile,
}: StudioFloorProps) {
  const [hoverTile, setHoverTile] = useState<GridPoint | null>(null);

  const tierDef = STUDIO_TIERS.find((t) => t.tier === state.studio.tier) ?? STUDIO_TIERS[0]!;
  const { w, h } = tierDef.gridSize;

  const activeModeFootprint = useMemo(() => {
    if (pendingBuildType) return STATION_DEFS[pendingBuildType].footprint;
    if (movingStationId) {
      const moving = state.studio.stations.find((s) => s.id === movingStationId);
      return moving ? STATION_DEFS[moving.type].footprint : null;
    }
    return null;
  }, [pendingBuildType, movingStationId, state.studio.stations]);

  const hoverValid = useMemo(() => {
    if (!hoverTile || !activeModeFootprint) return false;
    return canPlaceAt(
      tierDef.gridSize,
      state.studio.stations,
      activeModeFootprint,
      hoverTile,
      movingStationId ?? undefined,
    );
  }, [hoverTile, activeModeFootprint, tierDef.gridSize, state.studio.stations, movingStationId]);

  const occupiedCells = useMemo(() => {
    const map = new Map<string, StudioStation>();
    for (const st of state.studio.stations) {
      const foot = STATION_DEFS[st.type].footprint;
      for (let dy = 0; dy < foot.h; dy++) {
        for (let dx = 0; dx < foot.w; dx++) {
          map.set(`${st.position.x + dx},${st.position.y + dy}`, st);
        }
      }
    }
    return map;
  }, [state.studio.stations]);

  const activeSessionByStation = useMemo(() => {
    const map = new Map(state.training.active.map((s) => [s.stationId, s]));
    return map;
  }, [state.training.active]);

  const activeMcIds = useMemo(
    () => new Set(state.training.active.map((s) => s.mcId)),
    [state.training.active],
  );

  // Idle signed MCs stroll deterministically across free tiles in the room.
  const idleWanderers = useMemo(() => {
    const openTiles: GridPoint[] = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!occupiedCells.has(`${x},${y}`)) openTiles.push({ x, y });
      }
    }
    if (openTiles.length === 0) return [];

    const stepBucket = Math.floor(state.clock.totalTicks / 4);
    const taken = new Set<string>();
    const list: { mcId: string; pos: GridPoint; walking: boolean; facing: 'left' | 'right' }[] = [];

    for (const mcId of state.rosterOrder) {
      if (activeMcIds.has(mcId)) continue;
      const mc = getMcById(state, mcId);
      if (!mc) continue;

      const rng = createRng((mc.appearance.seed * 7919 + stepBucket * 101) >>> 0);
      const startIdx = rng.int(0, openTiles.length - 1);
      let chosen: GridPoint | null = null;
      for (let offset = 0; offset < openTiles.length; offset++) {
        const candidate = openTiles[(startIdx + offset) % openTiles.length]!;
        const key = `${candidate.x},${candidate.y}`;
        if (!taken.has(key)) {
          taken.add(key);
          chosen = candidate;
          break;
        }
      }
      if (chosen) {
        list.push({
          mcId,
          pos: chosen,
          walking: !state.clock.paused && mc.restWeeks === 0 && rng.chance(0.6),
          facing: rng.chance(0.5) ? 'left' : 'right',
        });
      }
    }
    return list;
  }, [h, w, occupiedCells, state, activeMcIds]);

  const modeBanner = pendingBuildType
    ? `Click a green tile footprint to build ${STATION_DEFS[pendingBuildType].name}`
    : movingStationId
      ? 'Click a destination tile footprint to relocate this station'
      : 'Click a station to train MCs, or click any open tile to build';

  return (
    <div className="min-w-0 rounded-md border border-border bg-card shadow-sm overflow-hidden">
      {/* Studio Room Wall Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-secondary/75 px-3 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-[family-name:var(--font-pixel)] text-xs sm:text-sm text-gold">
            {tierDef.name}
          </span>
          <Badge variant="muted">
            {w}×{h} Floor
          </Badge>
          <Badge variant="teal">
            {state.studio.stations.length}/{tierDef.maxStations} Stations
          </Badge>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          {pendingBuildType && <Plus className="h-3.5 w-3.5 text-teal" />}
          {movingStationId && <Move className="h-3.5 w-3.5 text-gold" />}
          <span>{modeBanner}</span>
        </div>
      </div>

      {/* Scrollable Pixel Room Container for wider higher-tier studios on small phones */}
      <div className="w-full max-w-full overflow-x-auto bg-background/90 p-3 sm:p-4">
        <div
          className="relative mx-auto grid rounded border-2 border-border bg-background shadow-inner select-none"
          style={{
            gridTemplateColumns: `repeat(${w}, minmax(76px, 1fr))`,
            gridTemplateRows: `repeat(${h}, minmax(104px, 1fr))`,
            minWidth: `${w * 76}px`,
            maxWidth: `${w * 112}px`,
          }}
          onMouseLeave={() => setHoverTile(null)}
        >
          {/* Base Floor Checkerboard Tiles */}
          {Array.from({ length: h }, (_, y) =>
            Array.from({ length: w }, (__, x) => {
              const occupied = occupiedCells.get(`${x},${y}`);
              const isDarkTile = (x + y) % 2 === 0;
              const inPreview =
                hoverTile &&
                activeModeFootprint &&
                x >= hoverTile.x &&
                x < hoverTile.x + activeModeFootprint.w &&
                y >= hoverTile.y &&
                y < hoverTile.y + activeModeFootprint.h;

              return (
                <button
                  key={`tile-${x}-${y}`}
                  type="button"
                  disabled={Boolean(occupied && occupied.id !== movingStationId)}
                  aria-label={`Studio tile ${x + 1}, ${y + 1}`}
                  onMouseEnter={() => setHoverTile({ x, y })}
                  onFocus={() => setHoverTile({ x, y })}
                  onClick={() => onClickEmptyTile({ x, y })}
                  style={{ gridColumn: x + 1, gridRow: y + 1 }}
                  className={`relative min-h-[104px] border border-border/25 transition-colors ${
                    isDarkTile ? 'bg-card/55' : 'bg-popover/60'
                  } ${
                    !occupied || occupied.id === movingStationId
                      ? 'hover:bg-secondary/70 cursor-pointer'
                      : 'cursor-default'
                  } ${
                    inPreview
                      ? hoverValid
                        ? 'ring-2 ring-inset ring-teal bg-teal/20'
                        : 'ring-2 ring-inset ring-crimson bg-crimson/20'
                      : ''
                  }`}
                />
              );
            }),
          )}

          {/* Placed Studio Stations */}
          {state.studio.stations.map((station) => {
            const def = STATION_DEFS[station.type];
            const session = activeSessionByStation.get(station.id);
            const trainingMc = session ? getMcById(state, session.mcId) : undefined;
            const drill = session ? DRILLS_BY_ID[session.drillId] : undefined;
            const isSelected = station.id === selectedStationId;
            const isMoving = station.id === movingStationId;

            const pct = session
              ? Math.max(
                  4,
                  Math.min(
                    100,
                    Math.round(
                      ((state.clock.totalTicks - session.startTick) /
                        Math.max(1, session.endTick - session.startTick)) *
                        100,
                    ),
                  ),
                )
              : 0;

            return (
              <button
                key={station.id}
                type="button"
                onClick={() => onSelectStation(station.id)}
                aria-label={`${def.name} Level ${station.level}`}
                style={{
                  gridColumn: `${station.position.x + 1} / span ${def.footprint.w}`,
                  gridRow: `${station.position.y + 1} / span ${def.footprint.h}`,
                }}
                className={`group relative z-10 m-1 flex flex-col justify-between overflow-visible rounded border p-1.5 text-left transition-colors cursor-pointer ${
                  isMoving
                    ? 'border-dashed border-gold/70 bg-secondary/40 opacity-50'
                    : isSelected
                      ? 'border-gold bg-secondary/95 ring-2 ring-gold/50 shadow-md'
                      : session
                        ? 'border-teal/65 bg-card/95 hover:border-gold/70'
                        : 'border-border bg-card/90 hover:border-gold/60 hover:bg-secondary/85'
                }`}
              >
                {/* Top Label & Level */}
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate font-[family-name:var(--font-game)] text-[11px] font-semibold text-foreground">
                    {def.name}
                  </span>
                  <span className="shrink-0 rounded bg-background/85 px-1 py-0.5 font-[family-name:var(--font-game)] text-[10px] font-bold text-gold tabular-nums">
                    Lv.{station.level}
                  </span>
                </div>

                {/* Station Sprite + Training MC + Taglish Shout */}
                <div className="relative flex flex-1 items-center justify-center gap-1 py-0.5">
                  <StationSprite
                    type={station.type}
                    level={station.level}
                    active={Boolean(session)}
                    scale={2}
                  />
                  {trainingMc && (
                    <div className="relative flex items-end">
                      <McSprite
                        appearance={trainingMc.appearance}
                        anim="train"
                        station={station.type}
                        scale={2}
                      />
                      <div className="pointer-events-none absolute -top-4 left-1/2 z-20 -translate-x-1/2 flex items-center gap-0.5 rounded border border-gold/70 bg-popover px-1.5 py-0.5 shadow-sm">
                        <EmoteSprite kind={STATION_EMOTES[station.type]} scale={1} />
                        {drill && (
                          <span className="whitespace-nowrap font-[family-name:var(--font-game)] text-[10px] font-bold text-gold">
                            {drill.shout}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Active Training Progress */}
                {session && trainingMc ? (
                  <div className="space-y-0.5">
                    <div className="flex items-center justify-between text-[10px] text-teal tabular-nums">
                      <span className="truncate font-medium">{trainingMc.stageName}</span>
                      <span>{pct}%</span>
                    </div>
                    <Progress value={pct} max={100} tone="teal" heightClass="h-1" />
                  </div>
                ) : (
                  <div className="text-[10px] text-muted-foreground truncate">
                    {def.focus.map((s) => s.slice(0, 3).toUpperCase()).join(' · ')}
                  </div>
                )}
              </button>
            );
          })}

          {/* Idle Wandering MCs */}
          {idleWanderers.map(({ mcId, pos, walking, facing }) => {
            const mc = getMcById(state, mcId);
            if (!mc) return null;
            return (
              <div
                key={`wander-${mcId}`}
                style={{ gridColumn: pos.x + 1, gridRow: pos.y + 1 }}
                className="pointer-events-none relative z-10 flex flex-col items-center justify-center"
              >
                {mc.restWeeks > 0 && (
                  <div className="absolute -top-2 right-1">
                    <EmoteSprite kind="sleep" scale={1} />
                  </div>
                )}
                <McSprite
                  appearance={mc.appearance}
                  anim={mc.restWeeks > 0 ? 'idle' : walking ? 'walk' : 'idle'}
                  facing={facing}
                  scale={2}
                />
                <span className="mt-0.5 max-w-full truncate rounded bg-background/85 px-1 font-[family-name:var(--font-game)] text-[9px] text-cream">
                  {mc.stageName}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Hired Staff Strip along bottom of studio */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-secondary/40 px-3 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-[family-name:var(--font-game)] text-muted-foreground">
            Crew on Floor:
          </span>
          {state.studio.staff.length === 0 ? (
            <span className="text-muted-foreground">Solo operation (hire staff in the Staff tab)</span>
          ) : (
            state.studio.staff.map((st) => (
              <span
                key={st.id}
                className="inline-flex items-center gap-1.5 rounded border border-border bg-card px-2 py-0.5"
              >
                <Sparkles className="h-3 w-3 text-teal" />
                <span className="font-[family-name:var(--font-game)] text-foreground">{st.nickname}</span>
                <span className="text-[11px] text-muted-foreground">Lv.{st.skill}</span>
              </span>
            ))
          )}
        </div>
        <span className="text-[11px] text-muted-foreground tabular-nums">
          {state.training.active.length} active drill{state.training.active.length === 1 ? '' : 's'}
        </span>
      </div>
    </div>
  );
}

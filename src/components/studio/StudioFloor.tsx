import { DossierNavigation } from '@/components/hud/DossierNavigation';
import { memo, useContext, useEffect, useRef, useMemo, useState, type KeyboardEvent } from 'react';
import { Move, Plus, Sparkles, Mic } from 'lucide-react';
import { KEY_ART, uiBorderImageStyle } from '@/assets/artManifest';
import { useGame } from '@/engine';
import { DRILLS_BY_ID, STATION_DEFS, STUDIO_TIERS } from '@/data';
import { createRng } from '@/lib/rng';
import { EmoteSprite, McSprite, StationSprite } from '@/sprites';
import type { EmoteKind } from '@/types/media';
import type { Appearance, Mood, GameState, GridPoint, StationType, StudioStation } from '@/types/game';
import { Badge, Progress } from '@/components/ui';
import { canPlaceAt } from './studioGrid';
import { useText } from '@/i18n';
import { useMotionAllowed } from '@/lib/pageActivity';

const STATION_EMOTES: Record<StationType, EmoteKind> = {
  writing_desk: 'idea',
  vocal_booth: 'music',
  cypher_corner: 'bars',
  heavy_bag: 'anger',
  video_lab: 'star',
  beat_station: 'music',
};

const MOOD_LINE: Record<Mood,string> = {
  fired_up: 'Game na game!', confident: 'Kaya ko ’to!', steady: 'Tamang ensayo.',
  tired: 'Pahinga muna.', tilted: 'Bawi tayo!', slump: 'Hanap ng ritmo…',
};
const WALK_DURATION_MS = 1400;

function useTrainingPopups() {
  const [popups, setPopups] = useState<{ id: string; station: string; text: string }[]>([]);
  useEffect(() => {
    const timers = new Set<number>();
    const unsubscribe = useGame.subscribe((next, previous) => {
      if (!next.feed.length || next.feed === previous.feed) return;
      const fresh = next.feed.filter(event => !previous.feed.includes(event));
      for (const event of fresh) {
        if (event.type !== 'training_done') continue;
        const result = event.result;
        const session = previous.state?.training.active.find(s => s.id === result.sessionId);
        if (!session) continue;
        const words = Object.entries(result.gains).filter(([, gain]) => gain > 0)
          .map(([stat, gain]) => '+' + gain + ' ' + stat.toUpperCase() + '!');
        if (result.great) words.unshift('GREAT!');
        if (fresh.some(e => e.type === 'combo' && e.mcId === result.mcId)) words.unshift('COMBO!');
        if (fresh.some(e => e.type === 'level_up' && e.mcId === result.mcId)) words.push('LEVEL UP!');
        setPopups(p => [...p, {id: session.id, station: session.stationId, text: words.join(' · ')}]);
        const timer = window.setTimeout(() => {
          setPopups(p => p.filter(item => item.id !== session.id));
          timers.delete(timer);
        }, 2400);
        timers.add(timer);
      }
    });
    return () => { unsubscribe(); timers.forEach(clearTimeout); };
  }, []);
  return popups;
}

export interface StudioFloorProps {
  studio: GameState['studio'];
  mcs: GameState['mcs'];
  rosterOrder: GameState['rosterOrder'];
  activeTraining: GameState['training']['active'];
  videos: GameState['videos'];
  trophyCount: number;
  tick: number;
  walkersPaused: boolean;
  selectedStationId: string | null;
  pendingBuildType: StationType | null;
  movingStationId: string | null;
  onSelectStation: (stationId: string) => void;
  onClickEmptyTile: (pos: GridPoint) => void;
  onCancelPlacement: () => void;
}

export const StudioFloor = memo(function StudioFloor({
  studio,
  mcs,
  rosterOrder,
  activeTraining,
  videos,
  trophyCount,
  tick,
  walkersPaused,
  selectedStationId,
  pendingBuildType,
  movingStationId,
  onSelectStation,
  onClickEmptyTile,
  onCancelPlacement,
}: StudioFloorProps) {
  const t = useText();
  const popups = useTrainingPopups();
  const peakViews = useMemo(
    () => Object.values(videos).reduce((max, video) => Math.max(max, video.views), 0),
    [videos],
  );
  const [talkingTo, setTalkingTo] = useState<string | null>(null);
  const dossier = useContext(DossierNavigation);
  const [hoverTile, setHoverTile] = useState<GridPoint | null>(null);
  const [focusedTile, setFocusedTile] = useState<GridPoint>({ x: 0, y: 0 });

  const tierDef = STUDIO_TIERS.find((t) => t.tier === studio.tier) ?? STUDIO_TIERS[0]!;
  const { w, h } = tierDef.gridSize;

  const activeModeFootprint = useMemo(() => {
    if (pendingBuildType) return STATION_DEFS[pendingBuildType].footprint;
    if (movingStationId) {
      const moving = studio.stations.find((s) => s.id === movingStationId);
      return moving ? STATION_DEFS[moving.type].footprint : null;
    }
    return null;
  }, [pendingBuildType, movingStationId, studio.stations]);

  const hoverValid = useMemo(() => {
    if (!hoverTile || !activeModeFootprint) return false;
    return canPlaceAt(
      tierDef.gridSize,
      studio.stations,
      activeModeFootprint,
      hoverTile,
      movingStationId ?? undefined,
    );
  }, [hoverTile, activeModeFootprint, tierDef.gridSize, studio.stations, movingStationId]);

  const occupiedCells = useMemo(() => {
    const map = new Map<string, StudioStation>();
    for (const st of studio.stations) {
      const foot = STATION_DEFS[st.type].footprint;
      for (let dy = 0; dy < foot.h; dy++) {
        for (let dx = 0; dx < foot.w; dx++) {
          map.set(`${st.position.x + dx},${st.position.y + dy}`, st);
        }
      }
    }
    return map;
  }, [studio.stations]);

  const activeSessionByStation = useMemo(() => {
    const map = new Map(activeTraining.map((s) => [s.stationId, s]));
    return map;
  }, [activeTraining]);

  const activeMcIds = useMemo(
    () => new Set(activeTraining.map((s) => s.mcId)),
    [activeTraining],
  );

  const occupancyKey = useMemo(() => Array.from(occupiedCells.keys()).sort().join('|'), [occupiedCells]);
  const openTiles = useMemo(() => {
    const occupied = new Set(occupancyKey.split('|'));
    const tiles: GridPoint[] = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!occupied.has(x + ',' + y)) tiles.push({ x, y });
      }
    }
    return tiles;
  }, [w, h, occupancyKey]);

  const modeBanner = pendingBuildType
    ? `Choose a tile for the ${STATION_DEFS[pendingBuildType].name}`
    : movingStationId
      ? 'Choose an open destination for this station'
      : t('floorHint');
  const guideStation = studio.stations.find((station) => station.type === 'writing_desk') ?? studio.stations[0];
  const buttonPosition = ({ x, y }: GridPoint) => {
    const station = occupiedCells.get(`${x},${y}`);
    return station && station.id !== movingStationId ? station.position : { x, y };
  };
  const tabStop = buttonPosition({ x: Math.min(focusedTile.x, w - 1), y: Math.min(focusedTile.y, h - 1) });
  const tabIndex = (x: number, y: number) => x === tabStop.x && y === tabStop.y ? 0 : -1;
  const handleGridKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!(event.target instanceof HTMLButtonElement)) return;
    const x = Number(event.target.dataset.column);
    const y = Number(event.target.dataset.row);
    const station = occupiedCells.get(`${x},${y}`);
    const foot = station && station.id !== movingStationId ? STATION_DEFS[station.type].footprint : { w: 1, h: 1 };
    let destination: GridPoint;
    switch (event.key) {
      case 'ArrowRight': destination = { x: x + foot.w, y }; break;
      case 'ArrowLeft': destination = { x: x - 1, y }; break;
      case 'ArrowDown': destination = { x, y: y + foot.h }; break;
      case 'ArrowUp': destination = { x, y: y - 1 }; break;
      case 'Home': destination = { x: 0, y: event.ctrlKey ? 0 : y }; break;
      case 'End': destination = { x: w - 1, y: event.ctrlKey ? h - 1 : y }; break;
      default: return;
    }
    event.preventDefault();
    if (destination.x < 0 || destination.x >= w || destination.y < 0 || destination.y >= h) return;
    const next = buttonPosition(destination);
    event.currentTarget.querySelector<HTMLButtonElement>(`[data-column="${next.x}"][data-row="${next.y}"]`)?.focus();
  };

  const movingStation = studio.stations.find((station) => station.id === movingStationId);

  const renderStation = (station: StudioStation, moving = false) => {
    const def = STATION_DEFS[station.type];
    const session = activeSessionByStation.get(station.id);
    const trainingMc = session ? mcs[session.mcId] : undefined;
    const drill = session ? DRILLS_BY_ID[session.drillId] : undefined;
    const isSelected = station.id === selectedStationId;
    const { x, y } = station.position;

    const pct = session
      ? Math.max(
          4,
          Math.min(
            100,
            Math.round(
              ((tick - session.startTick) /
                Math.max(1, session.endTick - session.startTick)) *
                100,
            ),
          ),
        )
      : 0;

    return (
      <button
        type="button"
        disabled={moving}
        aria-hidden={moving || undefined}
        data-column={x}
        data-row={y}
        data-guide-target={!moving && station.id === guideStation?.id ? 'desk' : undefined}
        tabIndex={tabIndex(x, y)}
        onFocus={() => setFocusedTile({ x, y })}
        onClick={() => onSelectStation(station.id)}
        aria-label={`${def.name} Level ${station.level}`}
        aria-pressed={isSelected}
        style={{
          zIndex: (station.position.y + def.footprint.h) * 100,
          gridColumn: `${station.position.x + 1} / span ${def.footprint.w}`,
          gridRow: `${station.position.y + 1} / span ${def.footprint.h}`,
        }}
        data-tall={def.footprint.h > 1 || undefined}
        data-back-row={station.position.y === 0 || undefined}
        className={`studio-station group relative min-w-0 ${moving ? "pointer-events-none opacity-50" : "cursor-pointer"}`}
      >
        {popups.filter(p => p.station === station.id).map(p =>
          <span key={p.id} role="status" className="training-stat-up">{p.text}</span>)}
        <span className="station-caption">{def.name} · Lv.{station.level}</span>
        <span className="studio-station-art">
          <StationSprite type={station.type} level={station.level} active={Boolean(session)} scale={3} />
        </span>
        {trainingMc && (
          <span className="training-mc">
            <McSprite appearance={trainingMc.appearance} anim="train" station={station.type} scale={2} />
            <span className="training-bubble">
              <span className="flex items-center justify-center gap-1">
                <EmoteSprite kind={STATION_EMOTES[station.type]} scale={1} />{drill?.shout}
              </span>
              <Progress value={pct} aria-label={trainingMc.stageName + ' training progress'} tone="teal" heightClass="h-1" />
            </span>
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="game-case min-w-0 overflow-hidden" style={uiBorderImageStyle('panelWood', 1)}>
      {/* Studio Room Wall Header */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border bg-card px-3 py-2 sm:px-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-game text-lg font-semibold leading-tight text-foreground">
            {tierDef.name}
          </span>
          <Badge variant="teal">
            {studio.stations.length}/{tierDef.maxStations} Stations
          </Badge>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
          {pendingBuildType && <Plus className="h-3.5 w-3.5 text-teal" />}
          {movingStationId && <Move className="h-3.5 w-3.5 text-gold" />}
          <span>{modeBanner}</span>
          {activeModeFootprint && (
            <button type="button" className="min-h-11 px-2 font-semibold text-teal underline md:min-h-8" onClick={onCancelPlacement}>
              Cancel
            </button>
          )}
        </div>
      </div>

      <div className="studio-wall" aria-hidden="true">
        <span className="studio-wall-panel" />
        {peakViews >= 100000 && <span className={'play-plaque ' + (peakViews >= 1000000 ? 'million' : '')}><i />{peakViews >= 1000000 ? '1M' : '100K'}</span>}
        <b className="wall-poster">FLIP<br />TOP</b>
        <span className="studio-window" style={{backgroundImage: `linear-gradient(90deg, transparent 48%, var(--frame) 48% 51%, transparent 51%), linear-gradient(125deg, transparent 42%, #fff4bd88 42% 49%, transparent 49%), url(${KEY_ART.studioCoverSmall})`}} />
        {studio.tier > 1 && <b className="wall-poster poster-rival">DOS<br />POR DOS</b>}
        {Array.from({ length: trophyCount }, (_, i) => <span className="mic-plaque" key={i}><Mic size={18} /></span>)}
        <span className="studio-wall-panel" />
      </div>

      <div className="studio-room w-full max-w-full overflow-x-auto">
        <div
          className="room-deck relative mx-auto grid select-none"
          style={{
            gridTemplateColumns: `repeat(${w}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${h}, clamp(46px, 13.2vw, 82px))`,
            minWidth: `${w * 46}px`,
            maxWidth: `${w * 112}px`,
          }}
          onMouseLeave={() => setHoverTile(null)}
        >
          <Floorboards w={w} h={h} />
          <span className="room-dust" aria-hidden="true"><i /><i /><i /></span>
          <div className="contents" role="grid" aria-label={t('studioFloor')} aria-colcount={w} aria-rowcount={h} onKeyDown={handleGridKey}>
            {Array.from({ length: h }, (_, y) => (
              <div className="contents" role="row" key={y}>
                {Array.from({ length: w }, (__, x) => {
                  const occupied = occupiedCells.get(`${x},${y}`);
                  if (occupied && occupied.id !== movingStationId) {
                    if (occupied.position.x !== x || occupied.position.y !== y) return null;
                    const { w: columns, h: rows } = STATION_DEFS[occupied.type].footprint;
                    return (
                      <div key={occupied.id} className="contents" role="gridcell" aria-colindex={x + 1}
                        aria-colspan={columns} aria-rowspan={rows}>
                        {renderStation(occupied)}
                      </div>
                    );
                  }

                  const inPreview = hoverTile && activeModeFootprint &&
                    x >= hoverTile.x && x < hoverTile.x + activeModeFootprint.w &&
                    y >= hoverTile.y && y < hoverTile.y + activeModeFootprint.h;
                  return (
                    <div key={x} className="contents" role="gridcell" aria-colindex={x + 1}>
                      <button
                        type="button"
                        data-column={x}
                        data-row={y}
                        tabIndex={tabIndex(x, y)}
                        aria-label={t('tile', { column: x + 1, row: y + 1 })}
                        onMouseEnter={() => setHoverTile({ x, y })}
                        onFocus={() => { setFocusedTile({ x, y }); setHoverTile({ x, y }); }}
                        onBlur={() => setHoverTile(null)}
                        onClick={() => onClickEmptyTile({ x, y })}
                        style={{ gridColumn: x + 1, gridRow: y + 1 }}
                        className={`studio-tile relative cursor-pointer hover:bg-secondary/70 ${inPreview
                          ? hoverValid ? 'ring-2 ring-inset ring-teal bg-teal/20' : 'ring-2 ring-inset ring-crimson bg-crimson/20'
                          : ''}`}
                      />
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
          {movingStation && renderStation(movingStation, true)}

          {/* Idle Wandering MCs */}
          {rosterOrder.filter(id => !activeMcIds.has(id)).slice(0, openTiles.length).map((id, i) => {
            const mc = mcs[id];
            return mc && <Walker key={id} name={mc.stageName} line={MOOD_LINE[mc.mood]}
              interactive={!pendingBuildType && !movingStationId} talking={talkingTo === id}
              onTalk={() => setTalkingTo(talkingTo === id ? null : id)} onDossier={() => dossier.open?.(id)}
              appearance={mc.appearance} tiles={openTiles} index={i}
              w={w} h={h} paused={walkersPaused || mc.restWeeks > 0 || talkingTo === id} />;
          })}
        </div>
      </div>

      {/* Hired Staff Strip along bottom of studio */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-card px-3 py-2 text-sm">
        <div className="flex flex-wrap items-center gap-2 text-muted-foreground">
          {rosterOrder.length} {rosterOrder.length === 1 ? 'MC' : 'MCs'}
          {studio.staff.length > 0 && (
            studio.staff.map((st) => (
              <span
                key={st.id}
                className="inline-flex items-center gap-1.5 rounded border border-border bg-card px-2 py-0.5"
              >
                <Sparkles className="h-3 w-3 text-teal" />
                <span className="font-[family-name:var(--font-game)] text-foreground">{st.nickname}</span>
                <span className="text-xs text-muted-foreground">Lv.{st.skill}</span>
              </span>
            ))
          )}
        </div>
        <span className="text-sm text-muted-foreground tabular-nums">
          {activeTraining.length} active drill{activeTraining.length === 1 ? '' : 's'}
        </span>
      </div>
    </div>
  );
});

function Walker({ appearance, tiles, index, w, h, paused, name, line, interactive, talking, onTalk, onDossier }: {
  name: string; line: string; interactive: boolean; talking: boolean; onTalk: () => void; onDossier: () => void;
  appearance: Appearance; tiles: GridPoint[]; index: number; w: number; h: number; paused: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const position = useRef<GridPoint | null>(null);
  const motion = useMotionAllowed();
  const [walking, setWalking] = useState(false);
  const [facing, setFacing] = useState<'left' | 'right'>('right');
  useEffect(() => {
    const el = ref.current;
    if (!el || !tiles.length) return;
    const rng = createRng(appearance.seed);
    let from = tiles.find(p => p.x === position.current?.x && p.y === position.current?.y)
      ?? tiles[(index + Math.floor(tiles.length / 2)) % tiles.length]!;
    let to = from;
    const move = ({ x, y }: GridPoint) => {
      el.style.transform = `translate(${100 * x}%, ${100 * y}%)`;
    };
    const setTilePosition = (tile: GridPoint) => {
      position.current = tile;
      el.style.zIndex = String((tile.y + 1) * 100 + 1);
      el.dataset.nearLeft = String(tile.x < 1);
      el.dataset.nearRight = String(tile.x >= w - 1.5);
      el.dataset.nearTop = String(tile.y < 1.6);
    };
    move(from);
    setTilePosition(from);
    setWalking(false);
    if (paused || !motion) return;
    let startedAt: number | undefined;
    let timer = 0;

    const finishWalk = () => {
      if (document.hidden) return;
      from = to;
      setTilePosition(from);
      startedAt = undefined;
      setWalking(false);
      timer = window.setTimeout(beginWalk, rng.int(400, 1800));
    };
    const beginWalk = () => {
      if (document.hidden) return;
      const neighbors = tiles.filter(p => Math.abs(p.x - from.x) + Math.abs(p.y - from.y) === 1);
      if (!neighbors.length) return;
      to = neighbors[rng.int(0, neighbors.length - 1)]!;
      if (to.x !== from.x) setFacing(to.x < from.x ? 'left' : 'right');
      if (to.y < from.y) el.style.zIndex = String((to.y + 1) * 100 + 1);
      setWalking(true);
      startedAt = performance.now();
      el.style.transition = `transform ${WALK_DURATION_MS}ms linear`;
      move(to);
      timer = window.setTimeout(finishWalk, WALK_DURATION_MS);
    };
    timer = window.setTimeout(beginWalk, rng.int(300, 1400));
    return () => {
      window.clearTimeout(timer);
      el.style.removeProperty('transition');
      if (startedAt !== undefined && performance.now() - startedAt >= WALK_DURATION_MS / 2) {
        position.current = to;
      }
    };
  }, [tiles, index, w, h, appearance.seed, paused, motion]);
  return <div className="studio-wanderer" ref={ref} style={{ left: 0, top: 0, width: 100 / w + '%', height: 100 / h + '%' }}>
    {interactive && <button type="button" className="walker-hit" aria-expanded={talking} aria-label={'Talk to ' + name} onClick={onTalk} />}
    {interactive && talking && <span className="walker-chat"><strong>{name}</strong>{line}
      <button type="button" onClick={onDossier}>Open Dossier</button></span>}
    <McSprite appearance={appearance} anim={walking ? 'walk' : 'idle'} facing={facing} scale={2} />
  </div>;
}

// Lay staggered boards in room coordinates so build cells remain invisible during play.
const Floorboards = memo(function Floorboards({w, h}: {w: number; h: number}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    const rng = createRng(513);
    const width = w * 48;
    const height = h * 40;
    const stains = ['#eac082', '#e4b577', '#ecc48b', '#e7b97c'];
    for (let y = 0; y < height; y += 10) {
      for (let x = -(y % 30) * 2; x < width; x += 67) {
        ctx.fillStyle = stains[rng.int(0, stains.length - 1)]!;
        ctx.fillRect(x, y, 67, 10);
        ctx.fillStyle = '#f5d39d';
        ctx.fillRect(x, y, 66, 1);
        ctx.fillStyle = '#c4955c';
        ctx.fillRect(x, y + 9, 67, 1);
        ctx.fillRect(x + 66, y, 1, 9);
        ctx.fillRect(x + 2, y + 4, 1, 1);
        ctx.fillStyle = '#d9ac71';
        const grain = x + rng.int(4, 24);
        ctx.fillRect(grain, y + 5, rng.int(6, 19), 1);
        ctx.fillRect(grain + 4, y + 4, 6, 1);
      }
    }
  }, [w,h]);
  return <canvas ref={ref} width={w * 48} height={h * 40} aria-hidden="true" className="room-boards pixel" />;
});

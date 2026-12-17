import {
  memo,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { X } from 'lucide-react';
import type { IsoPropKey, IsoTileKey } from '@/assets/artManifest';
import { DossierNavigation } from '@/components/hud/DossierNavigation';
import { Progress } from '@/components/ui';
import { DRILLS_BY_ID, STAFF_ROLES, STATION_DEFS, STUDIO_TIERS } from '@/data';
import { useGame } from '@/engine';
import { useText } from '@/i18n';
import { useMotionAllowed, usePageVisible } from '@/lib/pageActivity';
import { createRng } from '@/lib/rng';
import { formatPeso } from '@/lib/utils';
import { EmoteSprite } from '@/sprites';
import { PixelIcon } from '@/sprites/PixelIcon';
import {
  MC_GRID_H,
  MC_GRID_W,
  buildMcSpriteGrid,
  getMcFrameCount,
  getMcFrameKey,
} from '@/sprites/mcComposer';
import { getCachedOffscreenCanvas } from '@/sprites/pixelGrid';
import { isoPropArt, isoStationArt, isoTileArt, stationArt } from '@/sprites/roomArt';
import type {
  Appearance,
  GameState,
  GridPoint,
  Mood,
  StationType,
  StudioStation,
} from '@/types/game';
import type { EmoteKind } from '@/types/media';
import {
  drawDioramaSlab,
  drawFloatingChip,
  drawGrassTuft,
  drawGroundShadow,
  drawIsoProp,
  drawIsoStation,
  drawIsoTile,
  drawRoadDash,
  drawSkyAndClouds,
  drawStationOverlay,
  drawWallOrnaments,
  drawWallTrim,
  drawWindowSunbeams,
  sharedIsoImages,
  traceDiamond,
  traceFootprint,
  type FloatingChip,
} from './isoCanvasFallback';
import { getStudioDecor, type IsoPropPlacement } from './isoDecor';
import {
  HALF_H,
  HALF_W,
  TILE_W,
  WALL_H,
  clampCamera,
  deltaToIsoDir,
  getDefaultCamera,
  getStationAnchor,
  getTrainingStandSpot,
  gridToIso,
  isCameraOffset,
  isoToGrid,
  sameTile,
  screenToWorld,
  sortIsoDepth,
  tileKey,
  worldToScreen,
  type CameraState,
  type DepthSortable,
  type IsoDir,
} from './isoMath';
import { findIsoPath, pickWanderGoal } from './isoPathfinding';
import { canPlaceAt } from './studioGrid';

const STATION_EMOTES: Record<StationType, EmoteKind> = {
  writing_desk: 'idea',
  vocal_booth: 'music',
  cypher_corner: 'bars',
  heavy_bag: 'anger',
  video_lab: 'star',
  beat_station: 'music',
};

const MOOD_LINE: Record<Mood, string> = {
  fired_up: 'Game na game!',
  confident: 'Kaya ko ’to!',
  steady: 'Tamang ensayo.',
  tired: 'Pahinga muna.',
  tilted: 'Bawi tayo!',
  slump: 'Hanap ng ritmo…',
};

const IDLE_THOUGHTS: readonly string[] = ['Bars…', 'G!', '♪', 'Sakit!', 'Kape?', 'Bawi!', 'Multi!'];
const STAFF_THOUGHTS: readonly string[] = ['Loop!', 'Ayos!', '♪', 'Take 2!', 'Check!'];

const TILE_KEYS: readonly IsoTileKey[] = ['wood_a', 'wood_b', 'grass', 'sidewalk', 'road', 'wall_left', 'wall_right'];
const PROP_KEYS: readonly IsoPropKey[] = [
  'plant', 'fan', 'sofa', 'water_jug', 'vinyl_rack', 'corkboard', 'mini_fridge', 'boxes', 'door', 'tricycle',
];
const ALL_STATION_TYPES: readonly StationType[] = [
  'writing_desk', 'vocal_booth', 'cypher_corner', 'heavy_bag', 'video_lab', 'beat_station',
];

const DRAG_THRESHOLD_PX = 8;
const TRICYCLE_LEG_MS = 12_000;
const CHIBI_FOOT_Y = 37;

interface IsoAgent {
  id: string;
  kind: 'mc' | 'staff';
  name: string;
  subtitle?: string;
  line: string;
  appearance: Appearance;
  gx: number;
  gy: number;
  dir: IsoDir;
  path: GridPoint[];
  state: 'idle' | 'walk';
  waitMs: number;
  animMs: number;
  rest: boolean;
  bubble: { text: string; ttlMs: number } | null;
}

interface ActorMeta {
  id: string;
  kind: 'mc' | 'staff';
  name: string;
  subtitle?: string;
  line: string;
  appearance: Appearance;
  rest: boolean;
  seed: number;
}

interface DrawItem extends DepthSortable {
  draw: (ctx: CanvasRenderingContext2D) => void;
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

function getInitialViewport(): { w: number; h: number } {
  if (typeof window === 'undefined') return { w: 390, h: 640 };
  return {
    w: Math.max(320, window.innerWidth),
    h: Math.max(380, window.innerHeight - 130),
  };
}

function getStationHitCenter(station: StudioStation, def: { footprint: { w: number; h: number } }) {
  const anchor = getStationAnchor(station, def);
  const yLift = station.type === 'heavy_bag'
    ? 14
    : station.type === 'vocal_booth'
      ? 12
      : station.type === 'cypher_corner'
        ? 4
        : 8;
  return {
    wx: anchor.centerX,
    wy: anchor.centerY - yLift,
    anchor,
  };
}

function getStationHitBox(
  station: StudioStation,
  def: { footprint: { w: number; h: number } },
  cam: CameraState,
  vw: number,
  vh: number,
) {
  const { wx, wy, anchor } = getStationHitCenter(station, def);
  const screen = worldToScreen(wx, wy, cam, vw, vh);
  const bw = Math.max(46, Math.round(anchor.boxW * 0.68 * cam.zoom));
  const bh = Math.max(46, Math.round(anchor.diamondH * 0.88 * cam.zoom));
  return {
    left: Math.round(screen.x - bw / 2),
    top: Math.round(screen.y - bh / 2),
    width: bw,
    height: bh,
  };
}

function drawMiniThoughtBubble(ctx: CanvasRenderingContext2D, cx: number, cy: number, text: string): void {
  ctx.save();
  ctx.font = '700 8px "Atkinson Hyperlegible Next Variable", "Atkinson Hyperlegible Next", ui-sans-serif, sans-serif';
  const tw = Math.ceil(ctx.measureText(text).width);
  const bw = Math.max(18, tw + 8);
  const bh = 13;
  const bx = Math.round(cx - bw / 2);
  const by = Math.round(cy - bh - 3);

  ctx.fillStyle = '#2a1d15';
  ctx.fillRect(bx - 1, by, bw + 2, bh);
  ctx.fillRect(bx, by - 1, bw, bh + 2);
  ctx.fillRect(bx + Math.floor(bw / 2) - 1, by + bh, 3, 2);

  ctx.fillStyle = '#fffdf5';
  ctx.fillRect(bx, by, bw, bh);
  ctx.fillRect(bx + Math.floor(bw / 2), by + bh - 1, 1, 2);

  ctx.fillStyle = '#2a1d15';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, Math.round(cx), by + Math.ceil(bh / 2));
  ctx.restore();
}

function drawIslandSkirt(
  ctx: CanvasRenderingContext2D,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
): void {
  const west = gridToIso(minX, maxY + 1);
  const south = gridToIso(maxX + 1, maxY + 1);
  const east = gridToIso(maxX + 1, minY);
  const skirtH = 16;

  // Turf lip + warm barangay soil on left-front edge
  ctx.fillStyle = '#3c8c3e';
  ctx.beginPath();
  ctx.moveTo(west.x, west.y);
  ctx.lineTo(south.x, south.y);
  ctx.lineTo(south.x, south.y + 4);
  ctx.lineTo(west.x, west.y + 4);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#8b5e3c';
  ctx.beginPath();
  ctx.moveTo(west.x, west.y + 4);
  ctx.lineTo(south.x, south.y + 4);
  ctx.lineTo(south.x, south.y + skirtH);
  ctx.lineTo(west.x, west.y + skirtH);
  ctx.closePath();
  ctx.fill();

  // Slightly deeper shade on right-front edge
  ctx.fillStyle = '#2e7231';
  ctx.beginPath();
  ctx.moveTo(south.x, south.y);
  ctx.lineTo(east.x, east.y);
  ctx.lineTo(east.x, east.y + 4);
  ctx.lineTo(south.x, south.y + 4);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#6f482b';
  ctx.beginPath();
  ctx.moveTo(south.x, south.y + 4);
  ctx.lineTo(east.x, east.y + 4);
  ctx.lineTo(east.x, east.y + skirtH);
  ctx.lineTo(south.x, south.y + skirtH);
  ctx.closePath();
  ctx.fill();

  // Crisp diorama outline
  ctx.strokeStyle = '#2a1d15';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(west.x, west.y);
  ctx.lineTo(west.x, west.y + skirtH);
  ctx.lineTo(south.x, south.y + skirtH);
  ctx.lineTo(east.x, east.y + skirtH);
  ctx.lineTo(east.x, east.y);
  ctx.moveTo(south.x, south.y);
  ctx.lineTo(south.x, south.y + skirtH);
  ctx.stroke();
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
  const dossier = useContext(DossierNavigation);
  const pageVisible = usePageVisible();
  const motionAllowed = useMotionAllowed();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [viewport, setViewport] = useState(getInitialViewport);
  const [talkingTo, setTalkingTo] = useState<string | null>(null);
  const [hoverTile, setHoverTile] = useState<GridPoint | null>(null);
  const [focusedTile, setFocusedTile] = useState<GridPoint>({ x: 0, y: 0 });
  const [hoveredStationId, setHoveredStationId] = useState<string | null>(null);
  const [isPannedAway, setIsPannedAway] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [srStatus, setSrStatus] = useState<{ id: string; text: string }[]>([]);

  const tierDef = STUDIO_TIERS.find((item) => item.tier === studio.tier) ?? STUDIO_TIERS[0]!;
  const { w, h } = tierDef.gridSize;

  const peakViews = useMemo(
    () => Object.values(videos).reduce((max, video) => Math.max(max, video.views), 0),
    [videos],
  );

  const defaultCam = useMemo(
    () => getDefaultCamera(w, h, viewport.w, viewport.h),
    [w, h, viewport.w, viewport.h],
  );

  const camRef = useRef<CameraState>(defaultCam);
  const userMovedCamRef = useRef(false);
  const prevTierKeyRef = useRef(`${w}x${h}`);
  const viewportRef = useRef(viewport);
  viewportRef.current = viewport;

  const activeModeFootprint = useMemo(() => {
    if (pendingBuildType) return STATION_DEFS[pendingBuildType].footprint;
    if (movingStationId) {
      const moving = studio.stations.find((s) => s.id === movingStationId);
      return moving ? STATION_DEFS[moving.type].footprint : null;
    }
    return null;
  }, [pendingBuildType, movingStationId, studio.stations]);

  const activeModeType = useMemo<StationType | null>(() => {
    if (pendingBuildType) return pendingBuildType;
    if (movingStationId) {
      return studio.stations.find((s) => s.id === movingStationId)?.type ?? null;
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
          map.set(tileKey(st.position.x + dx, st.position.y + dy), st);
        }
      }
    }
    return map;
  }, [studio.stations]);

  const decor = useMemo(
    () => getStudioDecor(w, h, studio.tier, occupiedCells, trophyCount, peakViews),
    [w, h, studio.tier, occupiedCells, trophyCount, peakViews],
  );

  const walkerBlocked = useMemo(() => {
    const set = new Set<string>(occupiedCells.keys());
    for (const k of decor.walkerBlockedProps) set.add(k);
    return set;
  }, [occupiedCells, decor.walkerBlockedProps]);

  const openTiles = useMemo(() => {
    const tiles: GridPoint[] = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!walkerBlocked.has(tileKey(x, y))) tiles.push({ x, y });
      }
    }
    // Fallback if a packed room has every perimeter tile filled with decor props.
    if (tiles.length === 0) {
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (!occupiedCells.has(tileKey(x, y))) tiles.push({ x, y });
        }
      }
    }
    return tiles;
  }, [w, h, walkerBlocked, occupiedCells]);

  const activeSessionByStation = useMemo(
    () => new Map(activeTraining.map((s) => [s.stationId, s])),
    [activeTraining],
  );

  const activeMcIds = useMemo(
    () => new Set(activeTraining.map((s) => s.mcId)),
    [activeTraining],
  );

  const idleActors = useMemo<ActorMeta[]>(() => {
    const list: ActorMeta[] = [];
    for (const id of rosterOrder) {
      if (activeMcIds.has(id)) continue;
      const mc = mcs[id];
      if (!mc) continue;
      list.push({
        id,
        kind: 'mc',
        name: mc.stageName,
        line: MOOD_LINE[mc.mood],
        appearance: mc.appearance,
        rest: mc.restWeeks > 0,
        seed: mc.appearance.seed,
      });
    }
    for (const st of studio.staff) {
      list.push({
        id: `staff:${st.id}`,
        kind: 'staff',
        name: st.nickname,
        subtitle: `${STAFF_ROLES[st.role].name} · Lv.${st.skill}`,
        line: `“${st.quip}”`,
        appearance: st.appearance,
        rest: false,
        seed: st.appearance.seed + 700,
      });
    }
    return list;
  }, [rosterOrder, activeMcIds, mcs, studio.staff]);

  // Preload isometric art assets once.
  useEffect(() => {
    sharedIsoImages.preload([
      ...TILE_KEYS.map((k) => isoTileArt(k)),
      ...PROP_KEYS.map((k) => isoPropArt(k)),
      ...ALL_STATION_TYPES.map((s) => isoStationArt(s) ?? stationArt(s)),
    ]);
  }, []);

  // Reconcile autonomous A* agents (idle MCs + hired staff).
  const agentsRef = useRef<Map<string, IsoAgent>>(new Map());
  useMemo(() => {
    const map = agentsRef.current;
    const validIds = new Set(idleActors.map((a) => a.id));
    for (const existingId of Array.from(map.keys())) {
      if (!validIds.has(existingId)) map.delete(existingId);
    }
    const usedSpawns = new Set<string>();
    for (const agent of map.values()) {
      usedSpawns.add(tileKey(Math.floor(agent.gx), Math.floor(agent.gy)));
    }

    idleActors.forEach((actor, idx) => {
      const existing = map.get(actor.id);
      if (existing) {
        existing.name = actor.name;
        existing.subtitle = actor.subtitle;
        existing.line = actor.line;
        existing.appearance = actor.appearance;
        existing.rest = actor.rest;
        const curTile = tileKey(Math.floor(existing.gx), Math.floor(existing.gy));
        const inBounds = existing.gx >= 0 && existing.gy >= 0 && existing.gx < w && existing.gy < h;
        if ((!inBounds || walkerBlocked.has(curTile)) && openTiles.length > 0) {
          const spot = openTiles[idx % openTiles.length]!;
          existing.gx = spot.x + 0.5;
          existing.gy = spot.y + 0.5;
          existing.path = [];
          existing.state = 'idle';
        }
        return;
      }

      if (openTiles.length === 0) return;
      // Pick a pleasant spread-out starting tile near the middle-front of the studio.
      const preferredIdx = (Math.floor(openTiles.length * 0.52) + idx * 3) % openTiles.length;
      let chosen = openTiles[preferredIdx]!;
      if (usedSpawns.has(tileKey(chosen.x, chosen.y))) {
        const alt = openTiles.find((pt) => !usedSpawns.has(tileKey(pt.x, pt.y)));
        if (alt) chosen = alt;
      }
      usedSpawns.add(tileKey(chosen.x, chosen.y));
      const rng = createRng(actor.seed + 19);
      map.set(actor.id, {
        id: actor.id,
        kind: actor.kind,
        name: actor.name,
        subtitle: actor.subtitle,
        line: actor.line,
        appearance: actor.appearance,
        gx: chosen.x + 0.5,
        gy: chosen.y + 0.5,
        dir: idx % 2 === 0 ? 'se' : 'sw',
        path: [],
        state: 'idle',
        waitMs: rng.int(450, 1800),
        animMs: rng.int(0, 1200),
        rest: actor.rest,
        bubble: null,
      });
    });
  }, [idleActors, openTiles, walkerBlocked, w, h]);

  // Clear open chat bubble if entering placement mode or actor left.
  useEffect(() => {
    if (pendingBuildType || movingStationId) {
      setTalkingTo(null);
      return;
    }
    if (talkingTo && !idleActors.some((a) => a.id === talkingTo)) {
      setTalkingTo(null);
    }
  }, [pendingBuildType, movingStationId, talkingTo, idleActors]);

  // Clear hover tile when leaving placement mode.
  useEffect(() => {
    if (!activeModeFootprint) setHoverTile(null);
  }, [activeModeFootprint]);

  // Floating Kairosoft rising chips (drawn on canvas for crispness + sr-only live region).
  const chipsRef = useRef<FloatingChip[]>([]);
  const chipCounterRef = useRef(0);
  const triggerRedrawRef = useRef<() => void>(() => {});
  const worldTimeMsRef = useRef(0);

  // DOM node registries for zero-re-render 60fps overlay sync during pan/zoom/walk.
  const stationBtnRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const emptyBtnRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const trainingBubbleRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const walkerBtnRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const chatBubbleRef = useRef<HTMLDivElement | null>(null);

  const renderDataRef = useRef({
    w,
    h,
    stations: studio.stations,
    mcs,
    activeTraining,
    activeSessionByStation,
    decor,
    walkerBlocked,
    openTiles,
    selectedStationId,
    hoveredStationId,
    pendingBuildType,
    movingStationId,
    activeModeFootprint,
    activeModeType,
    hoverTile,
    hoverValid,
    focusedTile,
    talkingTo,
    motionAllowed,
    walkersPaused,
    defaultCam,
  });
  renderDataRef.current = {
    w,
    h,
    stations: studio.stations,
    mcs,
    activeTraining,
    activeSessionByStation,
    decor,
    walkerBlocked,
    openTiles,
    selectedStationId,
    hoveredStationId,
    pendingBuildType,
    movingStationId,
    activeModeFootprint,
    activeModeType,
    hoverTile,
    hoverValid,
    focusedTile,
    talkingTo,
    motionAllowed,
    walkersPaused,
    defaultCam,
  };

  // Sync camera automatically when studio tier expands or container resizes before user pans.
  useLayoutEffect(() => {
    const tierKey = `${w}x${h}`;
    if (prevTierKeyRef.current !== tierKey) {
      prevTierKeyRef.current = tierKey;
      userMovedCamRef.current = false;
      camRef.current = defaultCam;
      setIsPannedAway(false);
    } else if (!userMovedCamRef.current) {
      camRef.current = defaultCam;
    } else {
      camRef.current = clampCamera(camRef.current, w, h, viewport.w, viewport.h);
    }
    triggerRedrawRef.current();
  }, [w, h, defaultCam, viewport.w, viewport.h]);

  // Measure container cleanly (handles jsdom 0x0 fallback).
  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width >= 100 && rect.height >= 100) {
        const nw = Math.round(rect.width);
        const nh = Math.round(rect.height);
        setViewport((prev) => (prev.w === nw && prev.h === nh ? prev : { w: nw, h: nh }));
      }
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Subscribe to engine feed for Kairosoft rising feedback chips.
  useEffect(() => {
    const timers = new Set<number>();
    const pushChip = (text: string, wx: number, wy: number, bg: string, fg: string, delayMs: number) => {
      chipsRef.current.push({
        id: `chip-${++chipCounterRef.current}`,
        text,
        wx,
        wy,
        bg,
        fg,
        createdAt: performance.now(),
        delayMs,
        durationMs: 2100,
      });
    };
    const announce = (id: string, text: string) => {
      setSrStatus((prev) => [...prev.slice(-3), { id, text }]);
      const timer = window.setTimeout(() => {
        setSrStatus((prev) => prev.filter((item) => item.id !== id));
        timers.delete(timer);
      }, 2400);
      timers.add(timer);
    };

    const unsubscribe = useGame.subscribe((next, previous) => {
      if (!next.feed.length || next.feed === previous.feed) return;
      const fresh = next.feed.filter((event) => !previous.feed.includes(event));
      if (fresh.length === 0) return;

      const rd = renderDataRef.current;
      const centerIso = gridToIso(rd.w / 2, rd.h / 2);
      const stationWorldPos = (stationId: string | undefined) => {
        const st = rd.stations.find((s) => s.id === stationId)
          ?? previous.state?.studio.stations.find((s) => s.id === stationId);
        if (!st) return { x: centerIso.x, y: centerIso.y - 24 };
        const anchor = getStationAnchor(st, STATION_DEFS[st.type]);
        return { x: anchor.centerX, y: anchor.drawY + 8 };
      };
      const mcWorldPos = (mcId: string) => {
        const agent = agentsRef.current.get(mcId);
        if (agent) {
          const iso = gridToIso(agent.gx, agent.gy);
          return { x: iso.x, y: iso.y - 38 };
        }
        const sess = previous.state?.training.active.find((s) => s.mcId === mcId);
        if (sess) return stationWorldPos(sess.stationId);
        return { x: centerIso.x, y: centerIso.y - 24 };
      };

      const handledComboMc = new Set<string>();
      const handledLevelMc = new Set<string>();
      let spawned = false;

      for (const event of fresh) {
        if (event.type === 'training_done') {
          const result = event.result;
          const session = previous.state?.training.active.find((s) => s.id === result.sessionId);
          const pos = stationWorldPos(session?.stationId);
          let idx = 0;
          const words: string[] = [];

          if (fresh.some((e) => e.type === 'combo' && e.mcId === result.mcId)) {
            handledComboMc.add(result.mcId);
            pushChip('COMBO!', pos.x, pos.y - 12, '#e64545', '#fffdf5', idx * 170);
            words.push('COMBO!');
            idx++;
          }
          if (result.great) {
            pushChip('GREAT!', pos.x, pos.y - 8, '#ffbe2e', '#2a1d15', idx * 170);
            words.push('GREAT!');
            idx++;
          }
          for (const [stat, gain] of Object.entries(result.gains)) {
            if ((gain ?? 0) <= 0) continue;
            const label = `+${gain} ${stat.toUpperCase()}!`;
            pushChip(label, pos.x + (idx % 2 === 0 ? -6 : 6), pos.y, '#12645a', '#fffdf5', idx * 170);
            words.push(label);
            idx++;
          }
          if (fresh.some((e) => e.type === 'level_up' && e.mcId === result.mcId)) {
            handledLevelMc.add(result.mcId);
            pushChip('LEVEL UP!', pos.x, pos.y - 6, '#1b6591', '#fffdf5', idx * 170);
            words.push('LEVEL UP!');
          }
          if (words.length > 0) {
            announce(session?.id ?? result.sessionId, words.join(' · '));
            spawned = true;
          }
        } else if (event.type === 'cash' && Math.abs(event.delta) >= 50) {
          const pos = { x: centerIso.x, y: centerIso.y - 36 };
          const positive = event.delta > 0;
          const label = `${positive ? '+' : ''}${formatPeso(event.delta)}`;
          pushChip(label, pos.x, pos.y, positive ? '#227835' : '#a8322e', '#fffdf5', 0);
          spawned = true;
        }
      }

      for (const event of fresh) {
        if (event.type === 'combo' && !handledComboMc.has(event.mcId)) {
          const pos = mcWorldPos(event.mcId);
          pushChip('COMBO!', pos.x, pos.y, '#e64545', '#fffdf5', 0);
          spawned = true;
        } else if (event.type === 'level_up' && !handledLevelMc.has(event.mcId)) {
          const pos = mcWorldPos(event.mcId);
          pushChip('LEVEL UP!', pos.x, pos.y, '#1b6591', '#fffdf5', 0);
          spawned = true;
        }
      }

      if (spawned) {
        triggerRedrawRef.current();
        if (!renderDataRef.current.motionAllowed) {
          const timer = window.setTimeout(() => {
            triggerRedrawRef.current();
            timers.delete(timer);
          }, 2200);
          timers.add(timer);
        }
      }
    });

    return () => {
      unsubscribe();
      timers.forEach(clearTimeout);
    };
  }, []);

  const syncOverlay = useCallback(() => {
    const rd = renderDataRef.current;
    const cam = camRef.current;
    const { w: vw, h: vh } = viewportRef.current;

    for (const st of rd.stations) {
      if (st.id === rd.movingStationId) continue;
      const btn = stationBtnRefs.current.get(st.id);
      if (!btn) continue;
      const box = getStationHitBox(st, STATION_DEFS[st.type], cam, vw, vh);
      btn.style.transform = `translate3d(${box.left}px, ${box.top}px, 0)`;
      btn.style.width = `${box.width}px`;
      btn.style.height = `${box.height}px`;
    }

    for (const [k, btn] of emptyBtnRefs.current.entries()) {
      const [xs, ys] = k.split(',');
      const iso = gridToIso(Number(xs) + 0.5, Number(ys) + 0.5);
      const sc = worldToScreen(iso.x, iso.y, cam, vw, vh);
      const sz = Math.max(44, Math.round(32 * cam.zoom));
      btn.style.transform = `translate3d(${Math.round(sc.x - sz / 2)}px, ${Math.round(sc.y - sz / 2)}px, 0)`;
    }

    for (const session of rd.activeTraining) {
      const el = trainingBubbleRefs.current.get(session.id);
      if (!el) continue;
      const st = rd.stations.find((s) => s.id === session.stationId);
      if (!st) continue;
      const spot = getTrainingStandSpot(st, STATION_DEFS[st.type].footprint, { w: rd.w, h: rd.h });
      const iso = gridToIso(spot.gx, spot.gy);
      const sc = worldToScreen(iso.x, iso.y - 46, cam, vw, vh);
      const clampedX = Math.max(58, Math.min(vw - 58, Math.round(sc.x)));
      const clampedY = Math.max(44, Math.min(vh - 64, Math.round(sc.y)));
      el.style.transform = `translate3d(${clampedX}px, ${clampedY}px, 0) translate(-50%, -100%)`;
    }

    for (const [id, btn] of walkerBtnRefs.current.entries()) {
      const agent = agentsRef.current.get(id);
      if (!agent) continue;
      const iso = gridToIso(agent.gx, agent.gy);
      const sc = worldToScreen(iso.x, iso.y - 18, cam, vw, vh);
      btn.style.transform = `translate3d(${Math.round(sc.x - 22)}px, ${Math.round(sc.y - 22)}px, 0)`;
    }

    if (rd.talkingTo && chatBubbleRef.current) {
      const agent = agentsRef.current.get(rd.talkingTo);
      if (agent) {
        const iso = gridToIso(agent.gx, agent.gy);
        const sc = worldToScreen(iso.x, iso.y - 44, cam, vw, vh);
        const clampedX = Math.max(114, Math.min(vw - 114, Math.round(sc.x)));
        const clampedY = Math.max(124, Math.min(vh - 76, Math.round(sc.y)));
        chatBubbleRef.current.style.transform = `translate3d(${clampedX}px, ${clampedY}px, 0) translate(-50%, -100%)`;
      }
    }
  }, []);

  const stepAgents = useCallback((dtMs: number) => {
    const rd = renderDataRef.current;
    const dtSec = dtMs / 1000;
    const reserved = new Set<string>();
    for (const agent of agentsRef.current.values()) {
      const dest = agent.path[agent.path.length - 1];
      if (dest) reserved.add(tileKey(dest.x, dest.y));
      else reserved.add(tileKey(Math.floor(agent.gx), Math.floor(agent.gy)));
    }

    for (const agent of agentsRef.current.values()) {
      agent.animMs += dtMs;
      if (agent.bubble) {
        agent.bubble.ttlMs -= dtMs;
        if (agent.bubble.ttlMs <= 0) agent.bubble = null;
      }

      if (agent.rest || rd.talkingTo === agent.id) {
        agent.state = 'idle';
        agent.path = [];
        if (agent.rest && !agent.bubble && Math.floor(agent.animMs / 3600) % 2 === 0) {
          agent.bubble = { text: 'Zzz…', ttlMs: 1800 };
        }
        continue;
      }

      if (agent.state === 'idle') {
        agent.waitMs -= dtMs;
        if (agent.waitMs <= 0 && rd.openTiles.length > 1) {
          const curTile = { x: Math.floor(agent.gx), y: Math.floor(agent.gy) };
          const rng = createRng(Math.abs(agent.appearance.seed) + Math.floor(worldTimeMsRef.current));
          const goal = pickWanderGoal(curTile, rd.openTiles, rng, reserved);
          if (goal) {
            const path = findIsoPath(curTile, goal, rd.w, rd.h, rd.walkerBlocked);
            if (path.length > 0) {
              reserved.delete(tileKey(curTile.x, curTile.y));
              reserved.add(tileKey(goal.x, goal.y));
              agent.path = path;
              agent.state = 'walk';
              continue;
            }
          }
          agent.waitMs = rng.int(1200, 2600);
        }
      } else if (agent.state === 'walk') {
        const nextTile = agent.path[0];
        if (!nextTile || rd.walkerBlocked.has(tileKey(nextTile.x, nextTile.y))) {
          agent.path = [];
          agent.state = 'idle';
          agent.waitMs = 900;
          continue;
        }
        const tx = nextTile.x + 0.5;
        const ty = nextTile.y + 0.5;
        const dx = tx - agent.gx;
        const dy = ty - agent.gy;
        const dist = Math.hypot(dx, dy);
        const speed = agent.kind === 'staff' ? 0.92 : 1.15;
        const step = speed * dtSec;

        agent.dir = deltaToIsoDir(dx, dy, agent.dir);

        if (dist <= step) {
          agent.gx = tx;
          agent.gy = ty;
          agent.path.shift();
          if (agent.path.length === 0) {
            agent.state = 'idle';
            const rng = createRng(Math.abs(agent.appearance.seed) + Math.floor(worldTimeMsRef.current) + 31);
            agent.waitMs = rng.int(1300, 3400);
            if (rng.chance(0.22)) {
              const pool = agent.kind === 'staff' ? STAFF_THOUGHTS : IDLE_THOUGHTS;
              agent.bubble = { text: pool[rng.int(0, pool.length - 1)]!, ttlMs: 2400 };
            }
          }
        } else {
          agent.gx += (dx / dist) * step;
          agent.gy += (dy / dist) * step;
        }
      }
    }
  }, []);

  const drawFrame = useCallback((nowMs: number): boolean => {
    const canvas = canvasRef.current;
    if (!canvas) {
      syncOverlay();
      return false;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      syncOverlay();
      return false;
    }

    const rd = renderDataRef.current;
    const cam = camRef.current;
    const { w: vw, h: vh } = viewportRef.current;
    const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
    const targetW = Math.max(1, Math.round(vw * dpr));
    const targetH = Math.max(1, Math.round(vh * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const worldMs = worldTimeMsRef.current;
    const getTileImg = (k: IsoTileKey) => sharedIsoImages.get(isoTileArt(k));
    const getPropImg = (k: IsoPropKey) => sharedIsoImages.get(isoPropArt(k));
    const getStationImg = (type: StationType) => sharedIsoImages.get(isoStationArt(type) ?? stationArt(type));

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;

    // 1. Warm sunny Pinoy sky & gentle drifting pixel clouds
    drawSkyAndClouds(ctx, vw, vh, worldMs, rd.motionAllowed);

    // 2. Enter world-space isometric camera
    const originX = Math.round(vw / 2 - cam.x * cam.zoom);
    const originY = Math.round(vh / 2 - cam.y * cam.zoom);
    ctx.save();
    ctx.translate(originX, originY);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.imageSmoothingEnabled = false;

    const topLeftW = screenToWorld(-TILE_W, -TILE_W, cam, vw, vh);
    const botRightW = screenToWorld(vw + TILE_W, vh + TILE_W, cam, vw, vh);

    // 3. Exterior sunny Pinoy barangay diorama block (grass + sidewalk + kanto road)
    const minExtX = -2;
    const minExtY = -2;
    const maxExtX = rd.w + 3;
    const maxExtY = rd.h + 3;
    const sidewalkY = rd.h + 1;
    const roadY0 = rd.h + 2;
    const sidewalkX = rd.w + 1;
    const roadX0 = rd.w + 2;

    const grassImg = getTileImg('grass');
    const sidewalkImg = getTileImg('sidewalk');
    const roadImg = getTileImg('road');

    for (let gy = minExtY; gy <= maxExtY; gy++) {
      for (let gx = minExtX; gx <= maxExtX; gx++) {
        if (gx >= 0 && gx < rd.w && gy >= 0 && gy < rd.h) continue;
        const iso = gridToIso(gx, gy);
        if (
          iso.x + HALF_W < topLeftW.x ||
          iso.x - HALF_W > botRightW.x ||
          iso.y + 32 < topLeftW.y ||
          iso.y > botRightW.y
        ) {
          continue;
        }
        const onRoad = gy >= roadY0 || gx >= roadX0;
        const onSidewalk = !onRoad && (gy === sidewalkY || gx === sidewalkX);
        if (onRoad) {
          drawIsoTile(ctx, 'road', roadImg, iso.x - HALF_W, iso.y);
          // Only paint fallback lane dashes when the shipped road tile PNG is not yet loaded.
          if (!roadImg) {
            if (gy === roadY0 && gx < roadX0 && (gx + 10) % 2 === 0) {
              drawRoadDash(ctx, iso.x, iso.y + HALF_H, 'x');
            } else if (gx === roadX0 && gy < roadY0 && (gy + 10) % 2 === 0) {
              drawRoadDash(ctx, iso.x, iso.y + HALF_H, 'y');
            }
          }
        } else if (onSidewalk) {
          drawIsoTile(ctx, 'sidewalk', sidewalkImg, iso.x - HALF_W, iso.y);
        } else {
          const variant = Math.abs(gx * 3 + gy * 7) % 3;
          drawIsoTile(ctx, 'grass', grassImg, iso.x - HALF_W, iso.y, variant);
          const seed = Math.abs(gx * 13 + gy * 29 + 7);
          if (seed % 2 === 0) {
            const sway = rd.motionAllowed ? Math.round(Math.sin(worldMs / 650 + seed) * 1) : 0;
            drawGrassTuft(ctx, iso.x, iso.y, seed, sway);
          }
        }
      }
    }

    // Subtle earthy barangay diorama edge skirt
    drawIslandSkirt(ctx, minExtX, maxExtX, minExtY, maxExtY);

    // Cute cream stepping stones connecting the left entry door area to the sidewalk
    for (const [sx, sy] of [[-0.5, rd.h - 0.5], [-0.5, rd.h + 0.35], [0.2, rd.h + 0.7]] as const) {
      const p = gridToIso(sx, sy);
      ctx.fillStyle = '#efe7d6';
      traceDiamond(ctx, p.x, p.y - 4, 18, 9);
      ctx.fill();
      ctx.strokeStyle = '#9e9078';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Exterior props sitting strictly behind the back studio walls
    const backExtProps: IsoPropPlacement[] = [];
    const frontExtProps: IsoPropPlacement[] = [];
    for (const prop of rd.decor.exteriorProps) {
      if (prop.gx < 0 || prop.gy < 0) backExtProps.push(prop);
      else frontExtProps.push(prop);
    }
    backExtProps.sort((a, b) => a.gx + a.gy - (b.gx + b.gy));
    for (const prop of backExtProps) {
      const p = gridToIso(prop.gx, prop.gy);
      drawGroundShadow(ctx, p.x, p.y, 12 * (prop.shadowScale ?? 1), 5 * (prop.shadowScale ?? 1), 0.24);
      drawIsoProp(ctx, prop.key, getPropImg(prop.key), p.x, p.y, prop.flipX);
    }

    // 4. Cutaway interior back walls (left: gx = 0, right: gy = 0) + cap trim + wall ornaments
    const wallLeftImg = getTileImg('wall_left');
    const wallRightImg = getTileImg('wall_right');
    for (let gy = 0; gy < rd.h; gy++) {
      const p = gridToIso(0, gy);
      drawIsoTile(ctx, 'wall_left', wallLeftImg, p.x - HALF_W, p.y - WALL_H);
    }
    for (let gx = 0; gx < rd.w; gx++) {
      const p = gridToIso(gx, 0);
      drawIsoTile(ctx, 'wall_right', wallRightImg, p.x, p.y - WALL_H);
    }
    drawWallTrim(ctx, rd.w, rd.h, Boolean(wallLeftImg && wallRightImg));
    drawWallOrnaments(ctx, rd.decor.wallOrnaments, getPropImg, 'wall');

    // 5. Seamless alternating honey-wood floor tiles + sunbeams + doormat + front foundation slab
    const woodAImg = getTileImg('wood_a');
    const woodBImg = getTileImg('wood_b');
    for (let gy = 0; gy < rd.h; gy++) {
      for (let gx = 0; gx < rd.w; gx++) {
        const iso = gridToIso(gx, gy);
        const key: IsoTileKey = (gx + gy) % 2 === 0 ? 'wood_a' : 'wood_b';
        drawIsoTile(ctx, key, key === 'wood_a' ? woodAImg : woodBImg, iso.x - HALF_W, iso.y);
      }
    }
    drawWindowSunbeams(ctx, rd.decor.wallOrnaments, rd.w, rd.h);

    // Draw entry door(s) after the wood floor so the built-in red-and-gold doormat sits cleanly on top
    drawWallOrnaments(ctx, rd.decor.wallOrnaments, getPropImg, 'door');
    if (!getPropImg('door')) {
      const matPos = gridToIso(0.28, rd.h - 0.55);
      ctx.fillStyle = '#148f82';
      traceDiamond(ctx, matPos.x, matPos.y - 5, 22, 11);
      ctx.fill();
      ctx.strokeStyle = '#ffbe2e';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Subtle interior wall-floor crease shadow for grounded depth
    ctx.strokeStyle = 'rgba(42, 29, 21, 0.25)';
    ctx.lineWidth = 2;
    const nCorner = gridToIso(0, 0);
    const wCorner = gridToIso(0, rd.h);
    const eCorner = gridToIso(rd.w, 0);
    ctx.beginPath();
    ctx.moveTo(wCorner.x, wCorner.y);
    ctx.lineTo(nCorner.x, nCorner.y);
    ctx.lineTo(eCorner.x, eCorner.y);
    ctx.stroke();

    // Front 2:1 dark-wood cutaway diorama foundation lip
    drawDioramaSlab(ctx, rd.w, rd.h);

    // 6. Placement-mode diamond grid overlay + valid/blocked footprint preview
    if (rd.activeModeFootprint) {
      ctx.strokeStyle = 'rgba(42, 29, 21, 0.24)';
      ctx.lineWidth = 1;
      for (let gy = 0; gy < rd.h; gy++) {
        for (let gx = 0; gx < rd.w; gx++) {
          const iso = gridToIso(gx, gy);
          traceDiamond(ctx, iso.x, iso.y);
          ctx.stroke();
        }
      }
      if (rd.hoverTile) {
        traceFootprint(ctx, rd.hoverTile.x, rd.hoverTile.y, rd.activeModeFootprint.w, rd.activeModeFootprint.h);
        ctx.fillStyle = rd.hoverValid ? 'rgba(60, 184, 88, 0.44)' : 'rgba(230, 69, 69, 0.46)';
        ctx.fill();
        ctx.strokeStyle = rd.hoverValid ? '#14532d' : '#7f1d1d';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    // Selected / hovered station crisp diamond footprint glow under the station
    for (const st of rd.stations) {
      if (st.id === rd.movingStationId) continue;
      const isSelected = st.id === rd.selectedStationId;
      const isHovered = st.id === rd.hoveredStationId;
      if (!isSelected && !isHovered) continue;
      const foot = STATION_DEFS[st.type].footprint;
      traceFootprint(ctx, st.position.x, st.position.y, foot.w, foot.h);
      ctx.fillStyle = isSelected ? 'rgba(255, 190, 46, 0.34)' : 'rgba(255, 253, 245, 0.24)';
      ctx.fill();
      ctx.strokeStyle = isSelected ? '#ffbe2e' : '#fffdf5';
      ctx.lineWidth = isSelected ? 2.5 : 1.5;
      ctx.stroke();
    }

    // 7. True topological painter's depth-sorted render pass (stations + props + MCs + staff + tricycle)
    const drawList: DrawItem[] = [];

    const drawChibi = (
      appearance: Appearance,
      anim: 'idle' | 'walk' | 'train',
      animMs: number,
      dir: IsoDir,
      gx: number,
      gy: number,
      station?: StationType,
      bubbleText?: string | null,
      highlight = false,
    ) => {
      const iso = gridToIso(gx, gy);
      const stepMs = anim === 'walk' ? 145 : anim === 'train' ? 210 : 340;
      const count = getMcFrameCount(anim);
      const frame = rd.motionAllowed
        ? Math.floor((animMs + Math.abs(appearance.seed) * 97) / stepMs) % count
        : Math.abs(appearance.seed) % count;

      const grid = buildMcSpriteGrid(appearance, anim, frame, station, dir);
      const cacheKey = `${getMcFrameKey(appearance, anim, frame, station)}|${dir}`;
      const off = getCachedOffscreenCanvas(grid, cacheKey);

      drawGroundShadow(ctx, iso.x, iso.y, highlight ? 10 : 9, 4, highlight ? 0.36 : 0.28);
      if (highlight) {
        ctx.strokeStyle = '#ffbe2e';
        ctx.lineWidth = 1.5;
        traceDiamond(ctx, iso.x, iso.y - 6, 24, 12);
        ctx.stroke();
      }
      if (off) {
        const dx = Math.round(iso.x - MC_GRID_W / 2);
        const dy = Math.round(iso.y - CHIBI_FOOT_Y);
        ctx.drawImage(off, dx, dy, MC_GRID_W, MC_GRID_H);
      }
      if (bubbleText) {
        drawMiniThoughtBubble(ctx, iso.x, iso.y - 36, bubbleText);
      }
    };

    // Stations
    for (const st of rd.stations) {
      const def = STATION_DEFS[st.type];
      const anchor = getStationAnchor(st, def);
      const isMoving = st.id === rd.movingStationId;
      const isActive = rd.activeSessionByStation.has(st.id);
      const img = getStationImg(st.type);
      const needsSoftShadow = !img || (st.type !== 'cypher_corner' && st.type !== 'vocal_booth' && st.type !== 'heavy_bag');

      drawList.push({
        id: `st:${st.id}`,
        x0: st.position.x,
        y0: st.position.y,
        x1: st.position.x + def.footprint.w,
        y1: st.position.y + def.footprint.h,
        layerBias: st.type === 'cypher_corner' ? -1 : 0,
        draw: (c) => {
          c.save();
          if (isMoving) c.globalAlpha = 0.42;
          if (needsSoftShadow) {
            drawGroundShadow(c, anchor.centerX, anchor.centerY + 4, anchor.boxW * 0.28, anchor.diamondH * 0.18, 0.2);
          }
          drawIsoStation(c, st.type, img, anchor.drawX, anchor.drawY, anchor.spriteW, anchor.spriteH);
          if (!isMoving) {
            drawStationOverlay(
              c, st.type, st.level, isActive,
              anchor.drawX, anchor.drawY, anchor.spriteW, anchor.spriteH,
              worldMs, rd.motionAllowed,
            );
          }
          c.restore();
        },
      });
    }

    // Ghost station preview during Build / Move
    if (rd.activeModeFootprint && rd.activeModeType && rd.hoverTile && rd.hoverValid) {
      const ghostStation = { type: rd.activeModeType, position: rd.hoverTile };
      const anchor = getStationAnchor(ghostStation, { footprint: rd.activeModeFootprint });
      const img = getStationImg(rd.activeModeType);
      const ghostType = rd.activeModeType;
      drawList.push({
        id: 'ghost:preview',
        x0: rd.hoverTile.x,
        y0: rd.hoverTile.y,
        x1: rd.hoverTile.x + rd.activeModeFootprint.w,
        y1: rd.hoverTile.y + rd.activeModeFootprint.h,
        layerBias: 1,
        draw: (c) => {
          c.save();
          c.globalAlpha = 0.62;
          drawIsoStation(c, ghostType, img, anchor.drawX, anchor.drawY, anchor.spriteW, anchor.spriteH);
          c.restore();
        },
      });
    }

    // Cozy interior non-blocking perimeter props
    for (const prop of rd.decor.interiorProps) {
      const img = getPropImg(prop.key);
      drawList.push({
        id: prop.id,
        x0: prop.gx - 0.32,
        y0: prop.gy - 0.32,
        x1: prop.gx + 0.32,
        y1: prop.gy + 0.32,
        draw: (c) => {
          const p = gridToIso(prop.gx, prop.gy);
          drawGroundShadow(c, p.x, p.y + 1, 11 * (prop.shadowScale ?? 1), 4.5 * (prop.shadowScale ?? 1), 0.24);
          drawIsoProp(c, prop.key, img, p.x, p.y, prop.flipX);
        },
      });
    }

    // Front & side exterior barangay props
    for (const prop of frontExtProps) {
      const img = getPropImg(prop.key);
      drawList.push({
        id: prop.id,
        x0: prop.gx - 0.3,
        y0: prop.gy - 0.3,
        x1: prop.gx + 0.3,
        y1: prop.gy + 0.3,
        draw: (c) => {
          const p = gridToIso(prop.gx, prop.gy);
          // Account for SLAB_H visually? Exterior grass sits slightly lower naturally via the slab edge.
          drawGroundShadow(c, p.x, p.y + 1, 12 * (prop.shadowScale ?? 1), 5 * (prop.shadowScale ?? 1), 0.24);
          drawIsoProp(c, prop.key, img, p.x, p.y, prop.flipX);
        },
      });
    }

    // Active training MCs standing/bobbing facing their station
    for (const session of rd.activeTraining) {
      const mc = rd.mcs[session.mcId];
      const st = rd.stations.find((s) => s.id === session.stationId);
      if (!mc || !st || st.id === rd.movingStationId) continue;
      const spot = getTrainingStandSpot(st, STATION_DEFS[st.type].footprint, { w: rd.w, h: rd.h });
      drawList.push({
        id: `train:${mc.id}`,
        x0: spot.gx - 0.16,
        y0: spot.gy - 0.16,
        x1: spot.gx + 0.16,
        y1: spot.gy + 0.16,
        layerBias: 3,
        afterId: `st:${st.id}`,
        draw: () => {
          drawChibi(mc.appearance, 'train', worldMs, spot.dir, spot.gx, spot.gy, st.type);
        },
      });
    }

    // Wandering idle MCs & hired Staff
    for (const agent of agentsRef.current.values()) {
      const showThought = rd.talkingTo !== agent.id ? agent.bubble?.text : null;
      const isTalking = rd.talkingTo === agent.id;
      drawList.push({
        id: `agent:${agent.id}`,
        x0: agent.gx - 0.16,
        y0: agent.gy - 0.16,
        x1: agent.gx + 0.16,
        y1: agent.gy + 0.16,
        layerBias: 2,
        draw: () => {
          drawChibi(
            agent.appearance,
            agent.state,
            agent.animMs,
            agent.dir,
            agent.gx,
            agent.gy,
            undefined,
            showThought,
            isTalking,
          );
        },
      });
    }

    // Iconic passing Pinoy jeepney-teal tricycle cruising smoothly along the kanto road every ~12s!
    // Offset initial phase so the tricycle sits charmingly in view on the very first paused frame.
    const triCycle = (worldMs + TRICYCLE_LEG_MS * 0.64) % (TRICYCLE_LEG_MS * 2);
    const triLeg = triCycle < TRICYCLE_LEG_MS ? 0 : 1;
    const triU = (triCycle % TRICYCLE_LEG_MS) / TRICYCLE_LEG_MS;
    const triVisibleSpan = 0.86;
    if (triU <= triVisibleSpan) {
      const p = triU / triVisibleSpan;
      const triGx = triLeg === 0 ? minExtX + 0.4 + p * (maxExtX - minExtX + 0.1) : roadX0 + 0.92;
      const triGy = triLeg === 0 ? roadY0 + 0.92 : minExtY + 0.4 + p * (maxExtY - minExtY + 0.1);
      const triFlip = triLeg === 1;
      const triImg = getPropImg('tricycle');
      const engineBob = rd.motionAllowed && !rd.walkersPaused ? Math.floor(worldMs / 110) % 2 : 0;

      drawList.push({
        id: 'ext:tricycle',
        x0: triGx - 0.45,
        y0: triGy - 0.45,
        x1: triGx + 0.45,
        y1: triGy + 0.45,
        layerBias: 4,
        draw: (c) => {
          const iso = gridToIso(triGx, triGy);
          drawGroundShadow(c, iso.x, iso.y + 4, 21, 7, 0.34);
          drawIsoProp(c, 'tricycle', triImg, iso.x, iso.y - engineBob, triFlip);
        },
      });
    }

    const sorted = sortIsoDepth(drawList);
    for (const item of sorted) {
      item.draw(ctx);
    }

    ctx.restore();

    // 8. Rising Kairosoft floating feedback chips (screen space)
    if (chipsRef.current.length > 0) {
      const surviving: FloatingChip[] = [];
      for (const chip of chipsRef.current) {
        const sc = worldToScreen(chip.wx, chip.wy, cam, vw, vh);
        if (drawFloatingChip(ctx, chip, sc.x, sc.y, nowMs, rd.motionAllowed)) {
          surviving.push(chip);
        }
      }
      chipsRef.current = surviving;
    }

    // 9. Keep accessible DOM hit-targets & training bubbles pixel-locked to canvas
    syncOverlay();
    return chipsRef.current.length > 0;
  }, [syncOverlay]);

  // Repaint on asset image loads (even when paused or reduced motion!).
  useEffect(() => {
    return sharedIsoImages.subscribe(() => {
      triggerRedrawRef.current();
    });
  }, []);

  // Main animation loop — strictly pauses rAF when paused, reduced motion, or `document.hidden` (Phase 7 perf rule!).
  const shouldAnimate = pageVisible && motionAllowed && !walkersPaused;

  useEffect(() => {
    const hasRaf = typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function';
    let rafId = 0;
    let lastMs = performance.now();
    let disposed = false;

    const tick = (nowMs: number) => {
      rafId = 0;
      if (disposed || document.hidden) return;
      const dt = Math.min(100, Math.max(0, nowMs - lastMs));
      lastMs = nowMs;

      if (shouldAnimate && dt > 0) {
        worldTimeMsRef.current += dt;
        stepAgents(dt);
      }

      const hasChips = drawFrame(nowMs);
      if (hasRaf && (shouldAnimate || (hasChips && pageVisible && motionAllowed))) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const scheduleOne = () => {
      if (disposed) return;
      if (!hasRaf) {
        drawFrame(performance.now());
        return;
      }
      if (!rafId && !document.hidden) {
        lastMs = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    triggerRedrawRef.current = scheduleOne;
    // Draw immediately on mount / visibility / prop transitions.
    if (!document.hidden) {
      drawFrame(performance.now());
      if (shouldAnimate && hasRaf) {
        lastMs = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    }

    return () => {
      disposed = true;
      if (rafId && hasRaf) window.cancelAnimationFrame(rafId);
    };
  }, [shouldAnimate, pageVisible, motionAllowed, drawFrame, stepAgents]);

  // Synchronous repaint whenever studio state / placement / hover changes.
  useLayoutEffect(() => {
    drawFrame(performance.now());
  }, [
    drawFrame,
    studio,
    mcs,
    activeTraining,
    selectedStationId,
    hoveredStationId,
    pendingBuildType,
    movingStationId,
    hoverTile,
    talkingTo,
    trophyCount,
    peakViews,
    viewport,
  ]);

  // Pointer gestures: 1-finger pan (8px drag threshold), 2-finger pinch zoom, wheel zoom.
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const dragRef = useRef<{
    pointerId: number | null;
    startX: number;
    startY: number;
    camStartX: number;
    camStartY: number;
    moved: boolean;
    startedOnButton: boolean;
  }>({ pointerId: null, startX: 0, startY: 0, camStartX: 0, camStartY: 0, moved: false, startedOnButton: false });
  const pinchRef = useRef<{
    dist: number;
    zoom: number;
    worldMidX: number;
    worldMidY: number;
  } | null>(null);
  const suppressClickRef = useRef(false);

  const updatePannedFlag = useCallback(() => {
    const offset = isCameraOffset(camRef.current, renderDataRef.current.defaultCam);
    setIsPannedAway((prev) => (prev === offset ? prev : offset));
  }, []);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    // Ignore interactions inside overlay UI controls (chat bubble, re-center, placement cancel).
    if ((e.target as HTMLElement | null)?.closest('[data-iso-ui="true"]')) return;

    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    pointersRef.current.set(e.pointerId, { x: px, y: py });

    if (pointersRef.current.size === 1) {
      const startedOnButton = Boolean((e.target as HTMLElement | null)?.closest('button'));
      dragRef.current = {
        pointerId: e.pointerId,
        startX: px,
        startY: py,
        camStartX: camRef.current.x,
        camStartY: camRef.current.y,
        moved: false,
        startedOnButton,
      };
      pinchRef.current = null;
    } else if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const a = pts[0]!;
      const b = pts[1]!;
      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2;
      const worldMid = screenToWorld(midX, midY, camRef.current, viewportRef.current.w, viewportRef.current.h);
      pinchRef.current = {
        dist: Math.max(12, Math.hypot(b.x - a.x, b.y - a.y)),
        zoom: camRef.current.zoom,
        worldMidX: worldMid.x,
        worldMidY: worldMid.y,
      };
      dragRef.current.moved = true;
      suppressClickRef.current = true;
    }
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;

    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { x: px, y: py });
    }

    if (pointersRef.current.size === 2 && pinchRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const a = pts[0]!;
      const b = pts[1]!;
      const dist = Math.max(12, Math.hypot(b.x - a.x, b.y - a.y));
      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2;
      const { w: vw, h: vh } = viewportRef.current;
      const nextZoom = Math.max(0.65, Math.min(3, pinchRef.current.zoom * (dist / pinchRef.current.dist)));
      const nextCam: CameraState = {
        x: pinchRef.current.worldMidX - (midX - vw / 2) / nextZoom,
        y: pinchRef.current.worldMidY - (midY - vh / 2) / nextZoom,
        zoom: nextZoom,
      };
      const rd = renderDataRef.current;
      camRef.current = clampCamera(nextCam, rd.w, rd.h, vw, vh);
      userMovedCamRef.current = true;
      updatePannedFlag();
      triggerRedrawRef.current();
      return;
    }

    const drag = dragRef.current;
    if (drag.pointerId === e.pointerId && pointersRef.current.size === 1) {
      const dx = px - drag.startX;
      const dy = py - drag.startY;
      if (!drag.moved && Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX) {
        drag.moved = true;
        suppressClickRef.current = true;
        setIsDragging(true);
        try {
          el.setPointerCapture(e.pointerId);
        } catch {
          // Ignore synthetic pointer ids in automated browsers.
        }
      }
      if (drag.moved) {
        const rd = renderDataRef.current;
        const cam = camRef.current;
        camRef.current = clampCamera(
          { x: drag.camStartX - dx / cam.zoom, y: drag.camStartY - dy / cam.zoom, zoom: cam.zoom },
          rd.w,
          rd.h,
          viewportRef.current.w,
          viewportRef.current.h,
        );
        userMovedCamRef.current = true;
        updatePannedFlag();
        triggerRedrawRef.current();
        return;
      }
    }

    // Hover preview during Build / Move mode (desktop mouse)
    const rd = renderDataRef.current;
    if (rd.activeModeFootprint && pointersRef.current.size === 0) {
      const world = screenToWorld(px, py, camRef.current, viewportRef.current.w, viewportRef.current.h);
      const { gx, gy } = isoToGrid(world.x, world.y);
      const nextTile = gx >= 0 && gy >= 0 && gx < rd.w && gy < rd.h ? { x: gx, y: gy } : null;
      if (!sameTile(nextTile, rd.hoverTile)) setHoverTile(nextTile);
    }
  };

  const endPointer = (e: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const el = containerRef.current;
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchRef.current = null;

    const drag = dragRef.current;
    if (drag.pointerId === e.pointerId) {
      const wasMoved = drag.moved;
      const startedOnButton = drag.startedOnButton;
      drag.pointerId = null;
      drag.moved = false;
      setIsDragging(false);

      if (el && el.hasPointerCapture?.(e.pointerId)) {
        try {
          el.releasePointerCapture(e.pointerId);
        } catch {
          // Ignore if already released.
        }
      }

      if (wasMoved) {
        // Clear suppression on next macrotask in case pointerup doesn't fire a click.
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 50);
        return;
      }

      if (!cancelled && !startedOnButton && el) {
        const rect = el.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        const world = screenToWorld(px, py, camRef.current, viewportRef.current.w, viewportRef.current.h);
        const { gx, gy } = isoToGrid(world.x, world.y);
        const rd = renderDataRef.current;
        if (gx >= 0 && gy >= 0 && gx < rd.w && gy < rd.h) {
          onClickEmptyTile({ x: gx, y: gy });
        } else if (rd.talkingTo) {
          setTalkingTo(null);
        }
      }
    }
  };

  // Mouse wheel zoom centered on cursor.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if ((e.target as HTMLElement | null)?.closest('[data-iso-ui="true"]')) return;
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const { w: vw, h: vh } = viewportRef.current;
      const before = screenToWorld(px, py, camRef.current, vw, vh);
      const factor = e.deltaY < 0 ? 1.14 : 1 / 1.14;
      const nextZoom = Math.max(0.65, Math.min(3, camRef.current.zoom * factor));
      const rd = renderDataRef.current;
      camRef.current = clampCamera(
        {
          x: before.x - (px - vw / 2) / nextZoom,
          y: before.y - (py - vh / 2) / nextZoom,
          zoom: nextZoom,
        },
        rd.w,
        rd.h,
        vw,
        vh,
      );
      userMovedCamRef.current = true;
      updatePannedFlag();
      triggerRedrawRef.current();
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [updatePannedFlag]);

  const handleRecenter = () => {
    userMovedCamRef.current = false;
    camRef.current = defaultCam;
    setIsPannedAway(false);
    triggerRedrawRef.current();
  };

  // Accessible roving-tabindex keyboard grid navigation (preserves accessibility.test.ts).
  const guideStation = studio.stations.find((s) => s.type === 'writing_desk') ?? studio.stations[0];
  const buttonPosition = ({ x, y }: GridPoint) => {
    const station = occupiedCells.get(tileKey(x, y));
    return station && station.id !== movingStationId ? station.position : { x, y };
  };
  const tabStop = buttonPosition({ x: Math.min(focusedTile.x, w - 1), y: Math.min(focusedTile.y, h - 1) });
  const getTabIndex = (x: number, y: number) => (x === tabStop.x && y === tabStop.y ? 0 : -1);

  const handleGridKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!(event.target instanceof HTMLButtonElement)) return;
    const x = Number(event.target.dataset.column);
    const y = Number(event.target.dataset.row);
    const station = occupiedCells.get(tileKey(x, y));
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

  const renderCam = camRef.current;
  const talkingActor = talkingTo ? idleActors.find((a) => a.id === talkingTo) ?? null : null;
  const talkingAgent = talkingTo ? agentsRef.current.get(talkingTo) : undefined;
  const placementLabel = pendingBuildType
    ? `Place ${STATION_DEFS[pendingBuildType].name}`
    : movingStationId
      ? 'Tap an open tile to move'
      : null;

  return (
    <div
      ref={containerRef}
      className={`relative h-full w-full overflow-hidden select-none touch-none ${
        isDragging ? 'cursor-grabbing' : activeModeFootprint ? 'cursor-crosshair' : 'cursor-grab'
      }`}
      style={{ background: 'linear-gradient(180deg, rgba(138,211,245,0) 0%, rgba(216,243,255,0.28) 100%)' }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => endPointer(e, false)}
      onPointerCancel={(e) => endPointer(e, true)}
      onPointerLeave={() => {
        if (activeModeFootprint) setHoverTile(null);
      }}
      onClickCapture={(e) => {
        if (suppressClickRef.current) {
          suppressClickRef.current = false;
          e.stopPropagation();
          e.preventDefault();
        }
      }}
    >
      {/* Full-bleed crisp 2:1 isometric studio diorama canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pixel pointer-events-none block h-full w-full"
        style={{ imageRendering: 'pixelated' }}
      />

      {/* Screen-reader live region for rising stat/combo/level-up chips */}
      <div className="sr-only" aria-live="polite" aria-atomic="false">
        {srStatus.map((item) => (
          <span key={item.id} role="status">{item.text}</span>
        ))}
      </div>

      {/* Accessible Interactive Isometric Grid Overlay (stations + roving-tabindex empty tiles) */}
      <div
        role="grid"
        aria-label={t('studioFloor')}
        aria-colcount={w}
        aria-rowcount={h}
        onKeyDown={handleGridKey}
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        {Array.from({ length: h }, (_, y) => (
          <div key={y} role="row" className="contents">
            {Array.from({ length: w }, (__, x) => {
              const occupied = occupiedCells.get(tileKey(x, y));
              if (occupied && occupied.id !== movingStationId) {
                if (occupied.position.x !== x || occupied.position.y !== y) return null;
                const def = STATION_DEFS[occupied.type];
                const isSelected = occupied.id === selectedStationId;
                const isHovered = occupied.id === hoveredStationId;
                const isActive = activeSessionByStation.has(occupied.id);
                const box = getStationHitBox(occupied, def, renderCam, viewport.w, viewport.h);
                const zIdx = Math.round((x + y + def.footprint.w + def.footprint.h) * 10);

                return (
                  <div
                    key={occupied.id}
                    role="gridcell"
                    aria-colindex={x + 1}
                    aria-colspan={def.footprint.w}
                    aria-rowspan={def.footprint.h}
                    className="contents"
                  >
                    <button
                      ref={(node) => {
                        if (node) stationBtnRefs.current.set(occupied.id, node);
                        else stationBtnRefs.current.delete(occupied.id);
                      }}
                      type="button"
                      data-column={x}
                      data-row={y}
                      data-guide-target={occupied.id === guideStation?.id ? 'desk' : undefined}
                      tabIndex={getTabIndex(x, y)}
                      aria-label={`${def.name} Level ${occupied.level}`}
                      aria-pressed={isSelected}
                      onFocus={() => {
                        setFocusedTile({ x, y });
                        setHoveredStationId(occupied.id);
                      }}
                      onBlur={() => setHoveredStationId((prev) => (prev === occupied.id ? null : prev))}
                      onMouseEnter={() => setHoveredStationId(occupied.id)}
                      onMouseLeave={() => setHoveredStationId((prev) => (prev === occupied.id ? null : prev))}
                      onClick={() => onSelectStation(occupied.id)}
                      style={{
                        transform: `translate3d(${box.left}px, ${box.top}px, 0)`,
                        width: box.width,
                        height: box.height,
                        zIndex: isSelected ? zIdx + 200 : zIdx,
                      }}
                      className="group pointer-events-auto absolute left-0 top-0 min-h-[44px] min-w-[44px] touch-none cursor-pointer rounded-md border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2a1d15] focus-visible:ring-2 focus-visible:ring-[#fffdf5]"
                    >
                      <span
                        className={`pointer-events-none absolute left-1/2 -translate-x-1/2 whitespace-nowrap rounded border-2 border-[#2a1d15] bg-[#fffdf5] px-1.5 py-0.5 font-game text-xs font-bold leading-none text-[#2a1d15] shadow-[0_2px_0_#2a1d15] transition-opacity ${
                          isActive ? 'top-full mt-1' : 'bottom-full mb-1'
                        } ${
                          isSelected || isHovered ? 'opacity-100' : 'opacity-0 group-focus-visible:opacity-100'
                        }`}
                      >
                        {def.name} · Lv.{occupied.level}
                      </span>
                    </button>
                  </div>
                );
              }

              const iso = gridToIso(x + 0.5, y + 0.5);
              const sc = worldToScreen(iso.x, iso.y, renderCam, viewport.w, viewport.h);
              const sz = Math.max(44, Math.round(32 * renderCam.zoom));
              const k = tileKey(x, y);

              return (
                <div key={x} role="gridcell" aria-colindex={x + 1} className="contents">
                  <button
                    ref={(node) => {
                      if (node) emptyBtnRefs.current.set(k, node);
                      else emptyBtnRefs.current.delete(k);
                    }}
                    type="button"
                    data-column={x}
                    data-row={y}
                    tabIndex={getTabIndex(x, y)}
                    aria-label={t('tile', { column: x + 1, row: y + 1 })}
                    onFocus={() => {
                      setFocusedTile({ x, y });
                      if (activeModeFootprint) setHoverTile({ x, y });
                    }}
                    onBlur={() => {
                      if (activeModeFootprint) setHoverTile(null);
                    }}
                    onClick={() => onClickEmptyTile({ x, y })}
                    style={{
                      transform: `translate3d(${Math.round(sc.x - sz / 2)}px, ${Math.round(sc.y - sz / 2)}px, 0)`,
                      width: sz,
                      height: sz,
                    }}
                    className="pointer-events-none absolute left-0 top-0 rounded-sm border-0 bg-transparent p-0 opacity-0 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-[#2a1d15] focus-visible:ring-2 focus-visible:ring-[#fffdf5]"
                  />
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {/* Clickable hit-targets for wandering idle MCs & hired Staff (when not in placement mode) */}
      {!activeModeFootprint && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {idleActors.map((actor) => {
            const agent = agentsRef.current.get(actor.id);
            if (!agent) return null;
            const iso = gridToIso(agent.gx, agent.gy);
            const sc = worldToScreen(iso.x, iso.y - 18, renderCam, viewport.w, viewport.h);
            return (
              <button
                key={actor.id}
                ref={(node) => {
                  if (node) walkerBtnRefs.current.set(actor.id, node);
                  else walkerBtnRefs.current.delete(actor.id);
                }}
                type="button"
                aria-label={`Talk to ${actor.name}`}
                aria-expanded={talkingTo === actor.id}
                onClick={() => setTalkingTo((prev) => (prev === actor.id ? null : actor.id))}
                style={{
                  transform: `translate3d(${Math.round(sc.x - 22)}px, ${Math.round(sc.y - 22)}px, 0)`,
                  width: 44,
                  height: 44,
                  zIndex: 5,
                }}
                className="pointer-events-auto absolute left-0 top-0 min-h-[44px] min-w-[44px] touch-none cursor-pointer rounded-full border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-[#2a1d15] focus-visible:ring-2 focus-visible:ring-[#fffdf5]"
              />
            );
          })}
        </div>
      )}

      {/* Overhead Kairosoft training bubbles with accessible progress bars */}
      <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
        {activeTraining.map((session) => {
          const mc = mcs[session.mcId];
          const st = studio.stations.find((s) => s.id === session.stationId);
          if (!mc || !st || st.id === movingStationId) return null;
          const drill = DRILLS_BY_ID[session.drillId];
          const spot = getTrainingStandSpot(st, STATION_DEFS[st.type].footprint, { w, h });
          const iso = gridToIso(spot.gx, spot.gy);
          const sc = worldToScreen(iso.x, iso.y - 46, renderCam, viewport.w, viewport.h);
          const clampedX = Math.max(58, Math.min(viewport.w - 58, Math.round(sc.x)));
          const clampedY = Math.max(44, Math.min(viewport.h - 64, Math.round(sc.y)));
          const pct = Math.max(
            4,
            Math.min(
              100,
              Math.round(((tick - session.startTick) / Math.max(1, session.endTick - session.startTick)) * 100),
            ),
          );
          return (
            <div
              key={session.id}
              ref={(node) => {
                if (node) trainingBubbleRefs.current.set(session.id, node);
                else trainingBubbleRefs.current.delete(session.id);
              }}
              style={{
                transform: `translate3d(${clampedX}px, ${clampedY}px, 0) translate(-50%, -100%)`,
              }}
              className="absolute left-0 top-0 flex w-max max-w-[126px] flex-col gap-1 rounded border-2 border-[#2a1d15] bg-[#fffdf5] px-1.5 py-1 text-[#2a1d15] shadow-[0_2px_0_#2a1d15]"
            >
              <span className="flex items-center justify-center gap-1 font-game text-[11px] font-bold leading-none">
                <EmoteSprite kind={STATION_EMOTES[st.type]} scale={1} />
                <span className="truncate">{drill?.shout ?? drill?.name ?? 'Training'}</span>
              </span>
              <Progress
                value={pct}
                aria-label={`${mc.stageName} training progress`}
                tone="teal"
                heightClass="h-1.5"
              />
            </div>
          );
        })}
      </div>

      {/* Compact Kairosoft pop-in chat bubble when a wandering MC or staff is clicked */}
      {talkingActor && talkingAgent && !activeModeFootprint && (() => {
        const iso = gridToIso(talkingAgent.gx, talkingAgent.gy);
        const sc = worldToScreen(iso.x, iso.y - 44, renderCam, viewport.w, viewport.h);
        const clampedX = Math.max(114, Math.min(viewport.w - 114, Math.round(sc.x)));
        const clampedY = Math.max(124, Math.min(viewport.h - 76, Math.round(sc.y)));
        return (
          <div
            ref={chatBubbleRef}
            data-iso-ui="true"
            role="region"
            aria-label={talkingActor.name}
            style={{
              transform: `translate3d(${clampedX}px, ${clampedY}px, 0) translate(-50%, -100%)`,
            }}
            className="pointer-events-auto absolute left-0 top-0 z-20 flex w-[214px] flex-col gap-1.5 rounded-md border-2 border-[#2a1d15] bg-[#fffdf5] p-2.5 text-[#2a1d15] shadow-[0_3px_0_#2a1d15]"
          >
            <div className="flex items-start justify-between gap-1">
              <div className="min-w-0">
                <div className="truncate font-game text-xs font-bold leading-tight">{talkingActor.name}</div>
                {talkingActor.subtitle && (
                  <div className="truncate text-[10px] font-medium text-[#12645a]">{talkingActor.subtitle}</div>
                )}
              </div>
              <button
                type="button"
                aria-label={t('close')}
                onClick={() => setTalkingTo(null)}
                className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded border border-[#2a1d15]/30 bg-[#f6efd9] text-[#2a1d15] hover:bg-[#ffbe2e]"
              >
                <X className="size-3.5" />
              </button>
            </div>
            <p className="text-xs leading-snug text-[#33251b]">{talkingActor.line}</p>
            {talkingActor.kind === 'mc' && dossier.open && (
              <button
                type="button"
                onClick={() => {
                  setTalkingTo(null);
                  dossier.open?.(talkingActor.id);
                }}
                className="inline-flex min-h-9 w-full cursor-pointer items-center justify-center rounded border-2 border-[#2a1d15] bg-[#ffbe2e] px-2 py-1 font-game text-xs font-bold text-[#2a1d15] shadow-[inset_0_2px_0_rgba(255,255,255,0.5),0_2px_0_#2a1d15] hover:bg-[#ffd05c] active:translate-y-[1px]"
              >
                Open Dossier
              </button>
            )}
          </div>
        );
      })()}

      {/* Placement-mode compact top-center Kairosoft bar */}
      {placementLabel && (
        <div
          data-iso-ui="true"
          className="pointer-events-auto absolute left-1/2 top-2.5 z-20 flex -translate-x-1/2 items-center gap-2 rounded-md border-2 border-[#2a1d15] bg-[#fffdf5] py-1 pl-3 pr-1.5 text-[#2a1d15] shadow-[0_3px_0_#2a1d15]"
        >
          <PixelIcon name="build" size={16} />
          <span className="whitespace-nowrap font-game text-xs font-bold">{placementLabel}</span>
          <button
            type="button"
            onClick={onCancelPlacement}
            className="inline-flex min-h-9 cursor-pointer items-center justify-center rounded border-2 border-[#2a1d15] bg-[#a8322e] px-2.5 py-1 font-game text-xs font-bold text-[#fffdf5] shadow-[inset_0_2px_0_rgba(255,255,255,0.3),0_2px_0_#2a1d15] hover:bg-[#bf3b36] active:translate-y-[1px] sm:min-h-8"
          >
            {t('cancel')}
          </button>
        </div>
      )}

      {/* Subtle unobtrusive Kairosoft "Re-center" button — shown only when panned/zoomed far away */}
      {isPannedAway && (
        <button
          type="button"
          data-iso-ui="true"
          onClick={handleRecenter}
          aria-label="Re-center camera"
          className="pointer-events-auto absolute bottom-3 right-2.5 z-20 inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-1 rounded-md border-2 border-[#2a1d15] bg-[#fffdf5] px-2.5 py-1.5 font-game text-xs font-bold text-[#2a1d15] shadow-[inset_0_2px_0_rgba(255,255,255,0.75),0_3px_0_#2a1d15] hover:bg-[#f6efd9] active:translate-y-[2px] active:shadow-[0_1px_0_#2a1d15]"
        >
          <PixelIcon name="studio" size={16} />
          <span className="hidden sm:inline">Re-center</span>
        </button>
      )}
    </div>
  );
});

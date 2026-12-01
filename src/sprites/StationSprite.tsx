import { memo, useEffect, useRef, useState } from 'react';
import { useMotionAllowed } from '@/lib/pageActivity';
import { stationArt, useRoomImage } from './roomArt';
import { OUTLINE_COLOR, blendHex } from '@/assets/palettes';
import type { StationType } from '@/types/game';
import type { StationSpriteProps } from '@/types/media';
import {
  applyOutline,
  createGrid,
  drawHLine,
  drawVLine,
  fillRect,
  paintGridToContext,
  setPx,
  type PixelGrid,
} from './pixelGrid';

const STATION_W = 32;
const STATION_H = 32;

const stationGridCache = new Map<string, PixelGrid>();

function buildStationGrid(type: string, level: number, active: boolean, frame: number): PixelGrid {
  const clampedLevel = Math.max(1, Math.min(5, Math.round(level)));
  const animStep = active ? frame % 2 : 0;
  const key = `${type}|${clampedLevel}|${active ? 1 : 0}|${animStep}`;
  const existing = stationGridCache.get(key);
  if (existing) return existing;

  const grid = createGrid(STATION_W, STATION_H);
  const woodMain = clampedLevel >= 3 ? '#9a683a' : '#7b502c';
  const woodLight = clampedLevel >= 3 ? '#b9834c' : '#96653b';
  const woodDark = '#4e311a';
  const metal = clampedLevel >= 4 ? '#f2b632' : clampedLevel >= 2 ? '#9a92ad' : '#5c5570';
  const metalDark = clampedLevel >= 4 ? '#b9831a' : '#3a3056';
  const accent = clampedLevel >= 4 ? '#f2b632' : '#3cc4b8';
  const hot = active ? '#e8384f' : '#5c5570';
  const screen = active ? (animStep === 0 ? '#3cc4b8' : '#72efe3') : '#241d38';

  switch (type as StationType | 'lounge' | 'merch_shelf') {
    case 'writing_desk': {
      // Kairosoft writer's desk: table, lamp, notebook, stack of rhyme books
      fillRect(grid, 4, 15, 24, 3, woodLight);
      fillRect(grid, 4, 18, 24, 3, woodMain);
      drawVLine(grid, 5, 21, 7, woodDark);
      drawVLine(grid, 26, 21, 7, woodDark);
      drawVLine(grid, 8, 21, 5, woodDark);
      drawVLine(grid, 23, 21, 5, woodDark);

      // Plastic Monobloc stool tucked in front (upgrade to padded chair at Lv3+)
      const chairCol = clampedLevel >= 3 ? '#3cc4b8' : '#d8d2c8';
      fillRect(grid, 13, 21, 6, 3, chairCol);
      drawVLine(grid, 13, 24, 4, '#5c5570');
      drawVLine(grid, 18, 24, 4, '#5c5570');

      // Open rhyme notebook & ballpen on desk
      fillRect(grid, 11, 13, 8, 3, '#f6ecd8');
      drawVLine(grid, 15, 13, 3, '#b3a6c9');
      setPx(grid, 12, 14, '#2c2442');
      setPx(grid, 17, 14, '#2c2442');
      setPx(grid, 20, 14, '#f2b632'); // gold pen

      // Desk lamp (glows amber when active or lv2+)
      drawVLine(grid, 7, 10, 5, metal);
      fillRect(grid, 6, 8, 4, 3, clampedLevel >= 3 ? '#f2b632' : '#e8384f');
      if (active) {
        setPx(grid, 8, 11, '#fff6e8');
        setPx(grid, 9, 12, '#f2b632');
      }
      // Stack of dictionary/rhyme books at right
      fillRect(grid, 22, 11, 5, 4, '#e8384f');
      drawHLine(grid, 22, 12, 5, '#3cc4b8');
      if (clampedLevel >= 2) {
        fillRect(grid, 22, 9, 4, 2, '#f2b632');
      }
      break;
    }

    case 'vocal_booth': {
      // Closet/booth acoustic foam frame + condenser mic + VU level LEDs
      fillRect(grid, 5, 5, 22, 23, '#241d38');
      fillRect(grid, 7, 7, 18, 19, '#1a1426');
      // Egg-crate acoustic foam pattern
      for (let fy = 8; fy <= 17; fy += 2) {
        for (let fx = 8; fx <= 23; fx += 2) {
          setPx(grid, fx, fy, clampedLevel >= 3 ? '#3a3056' : '#2c2442');
        }
      }
      // Window glass pane
      fillRect(grid, 9, 9, 14, 7, '#1f2b3d');
      drawHLine(grid, 10, 10, 4, '#3cc4b8');
      // Mic stand + pop filter inside
      drawVLine(grid, 16, 13, 12, metal);
      fillRect(grid, 13, 25, 7, 2, metalDark);
      fillRect(grid, 15, 11, 3, 3, clampedLevel >= 4 ? '#f2b632' : '#d8d2c8');
      if (clampedLevel >= 2) {
        // Pop filter disc
        fillRect(grid, 12, 12, 2, 2, '#14101f');
        setPx(grid, 12, 12, '#5c5570');
      }
      // "ON AIR" / VU status bar at top
      fillRect(grid, 11, 4, 10, 3, '#14101f');
      fillRect(grid, 12, 5, 8, 1, active ? (animStep === 0 ? '#e8384f' : '#f2b632') : '#4d465e');
      break;
    }

    case 'cypher_corner': {
      // Sidewalk/street corner with speaker boombox + floor mat + street cone/milk crate
      // Painted street tile mat
      fillRect(grid, 4, 18, 24, 10, '#315b51');
      for (let y = 20; y < 28; y += 2) {
        drawHLine(grid, 5, y, 22, '#477969');
        setPx(grid, 4, y, '#d6b27a');
        setPx(grid, 27, y, '#d6b27a');
      }
      drawHLine(grid, 5, 19, 22, '#e6b963');
      // Yellow/teal corner chalk circle
      drawHLine(grid, 10, 22, 12, '#f2b632');
      drawHLine(grid, 10, 25, 12, '#f2b632');
      setPx(grid, 9, 23, '#3cc4b8');
      setPx(grid, 22, 23, '#3cc4b8');

      // Milk crate + Speaker amp stack
      fillRect(grid, 6, 11, 9, 10, '#1f1930');
      fillRect(grid, 7, 12, 7, 8, '#6d6653');
      drawHLine(grid, 8, 12, 3, '#efd798');
      setPx(grid, 13, 12, '#df9a55');
      // Woofer cone
      fillRect(grid, 8, 14, 5, 5, '#14101f');
      fillRect(grid, 9, 15, 3, 3, active && animStep === 1 ? '#f2b632' : '#5c5570');
      setPx(grid, 10, 16, active ? '#e8384f' : '#3a3056');
      if (clampedLevel >= 3) {
        // Stacked second amp cabinet
        fillRect(grid, 17, 13, 8, 8, '#1f1930');
        fillRect(grid, 19, 15, 4, 4, active && animStep === 0 ? '#3cc4b8' : '#4d465e');
      }
      // Mic on portable stand
      drawVLine(grid, 16, 10, 10, metal);
      setPx(grid, 16, 9, '#f2b632');
      if (active) {
        setPx(grid, 11, 8, '#3cc4b8');
        setPx(grid, 13, 7, '#f2b632');
      }
      break;
    }

    case 'heavy_bag': {
      // Overhead steel frame + hanging leather punching bag
      fillRect(grid, 8, 4, 16, 3, metalDark);
      drawHLine(grid, 9, 5, 14, metal);
      drawVLine(grid, 9, 7, 21, metalDark);
      drawVLine(grid, 22, 7, 21, metalDark);
      fillRect(grid, 7, 27, 5, 2, metal);
      fillRect(grid, 20, 27, 5, 2, metal);

      // Chain + heavy bag (swings 1px on active frame!)
      const swing = active && animStep === 1 ? 1 : 0;
      drawVLine(grid, 15 + swing, 7, 3, '#d8d2c8');
      const bagCol = clampedLevel >= 4 ? '#f2b632' : '#e8384f';
      const bagShade = clampedLevel >= 4 ? '#b9831a' : '#962235';
      fillRect(grid, 12 + swing, 10, 7, 13, bagCol);
      drawVLine(grid, 12 + swing, 10, 13, bagShade);
      drawHLine(grid, 12 + swing, 13, 7, '#f6ecd8'); // athletic tape band
      if (clampedLevel >= 2) {
        drawHLine(grid, 12 + swing, 19, 7, '#14101f');
      }
      if (active && animStep === 1) {
        // Impact flash lines
        setPx(grid, 20, 15, '#fff6e8');
        setPx(grid, 21, 14, '#f2b632');
      }
      break;
    }

    case 'video_lab': {
      // Editing desk + monitor(s) + ring light on tripod + camera
      fillRect(grid, 4, 17, 24, 4, woodMain);
      drawHLine(grid, 4, 17, 24, woodLight);
      drawVLine(grid, 6, 21, 7, woodDark);
      drawVLine(grid, 25, 21, 7, woodDark);

      // Laptop / Editing Monitor
      fillRect(grid, 10, 9, 11, 8, '#1f1930');
      fillRect(grid, 11, 10, 9, 6, screen);
      drawHLine(grid, 12, 13, 7, '#e8384f'); // YouTube timeline scrubber bar
      fillRect(grid, 14, 17, 3, 1, metal);

      // Dual monitor at Lv3+
      if (clampedLevel >= 3) {
        fillRect(grid, 21, 10, 6, 6, '#1f1930');
        fillRect(grid, 22, 11, 4, 4, active ? '#f2b632' : '#2c2442');
      }

      // Ring light on tripod at left
      drawVLine(grid, 7, 12, 14, metal);
      fillRect(grid, 5, 6, 5, 5, active ? '#fff6e8' : '#9a92ad');
      fillRect(grid, 6, 7, 3, 3, '#1f1930');
      if (active) {
        setPx(grid, 7, 8, '#f2b632');
      }
      break;
    }

    case 'beat_station': {
      // Producer table + MPC drum pads + turntable vinyl + crate of lola's records
      fillRect(grid, 4, 16, 24, 4, woodMain);
      drawHLine(grid, 4, 16, 24, woodLight);
      drawVLine(grid, 6, 20, 8, woodDark);
      drawVLine(grid, 25, 20, 8, woodDark);

      // MPC Sampler + glowing 4x4 drum pads
      fillRect(grid, 7, 11, 10, 5, '#d8d2c8');
      fillRect(grid, 8, 12, 4, 3, '#1f1930');
      const padOn = active ? (animStep === 0 ? '#f2b632' : '#3cc4b8') : '#5c5570';
      setPx(grid, 9, 13, padOn);
      setPx(grid, 10, 12, '#e8384f');
      setPx(grid, 11, 13, padOn);
      fillRect(grid, 13, 12, 3, 2, screen); // LCD screen

      // Turntable with spinning vinyl record!
      fillRect(grid, 18, 12, 8, 4, '#2c2442');
      fillRect(grid, 19, 12, 5, 3, '#14101f');
      setPx(grid, 21, 13, active && animStep === 1 ? '#f2b632' : '#e8384f');

      // Crate of vinyl records underneath
      fillRect(grid, 10, 21, 12, 6, '#b84a39');
      for (let rx = 12; rx <= 20; rx += 2) {
        drawVLine(grid, rx, 20, 3, rx % 4 === 0 ? '#f2b632' : '#3cc4b8');
      }
      break;
    }

    case 'lounge': {
      // Bonus fallback: Couch + sari-sari cooler
      fillRect(grid, 5, 13, 22, 11, '#b84a39');
      fillRect(grid, 7, 15, 18, 6, '#e8384f');
      fillRect(grid, 5, 24, 3, 3, woodDark);
      fillRect(grid, 24, 24, 3, 3, woodDark);
      break;
    }

    case 'merch_shelf':
    default: {
      // Bonus fallback: Streetwear merch display rack
      fillRect(grid, 6, 7, 20, 20, woodMain);
      fillRect(grid, 8, 9, 16, 16, '#1f1930');
      fillRect(grid, 10, 11, 5, 5, '#f2b632');
      fillRect(grid, 17, 11, 5, 5, '#3cc4b8');
      fillRect(grid, 10, 18, 12, 4, '#e8384f');
      break;
    }
  }

  // Level upgrade LED pips along bottom front edge (1..5)
  for (let i = 0; i < clampedLevel; i++) {
    setPx(grid, 10 + i * 3, 29, i === clampedLevel - 1 && active ? hot : accent);
    setPx(grid, 11 + i * 3, 29, accent);
  }

  const cabinet = createGrid(64, 64);
  // Project the detailed front plane and its recessed timber/enamel casing.
  for (let depth = 5; depth >= 0; depth--) {
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        const color = grid[y]?.[x];
        if (!color) continue;
        const px = 1 + Math.floor(x * 1.65) + depth;
        const py = 9 + Math.floor(y * 1.5 + x * 0.12) - depth;
        const face = depth ? blendHex(color, depth === 5 ? '#ffe1a1' : '#644329', 0.38) : color;
        fillRect(cabinet, px, py, 2, 2, face);
      }
    }
  }
  const outlined = applyOutline(cabinet, OUTLINE_COLOR);
  if (stationGridCache.size > 200) stationGridCache.clear();
  stationGridCache.set(key, outlined);
  return outlined;
}

/**
 * Kairosoft-style pixel-art studio station sprite (32x32 logical grid).
 * Visually scales upgrade level (1..5) and animates when `active` is true.
 */
export const StationSprite = memo(function StationSprite({
  type,
  level = 1,
  active = false,
  scale = 2,
  className,
}: StationSpriteProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const safeScale = Math.max(1, Math.round(scale));
  const art = useRoomImage(stationArt(type));
  const width = STATION_W * safeScale;
  const height = STATION_H * safeScale;
  const [frame, setFrame] = useState(0);
  const motion = useMotionAllowed();

  useEffect(() => {
    if (!active || typeof window === 'undefined') {
      setFrame(0);
      return;
    }
    if (!motion) return;

    const timer = window.setInterval(() => {
      if (!document.hidden) setFrame((f) => (f + 1) % 2);
    }, 340);
    return () => window.clearInterval(timer);
  }, [active, motion]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, 64, 64);
    ctx.imageSmoothingEnabled = false;
    if (art) {
      const factor = 64 / Math.max(art.width, art.height);
      ctx.drawImage(art, (64 - art.width * factor) / 2, 64 - art.height * factor, art.width * factor, art.height * factor);
      if (active) {
        const light = frame % 2 ? '#ffcf76' : '#c98443';
        switch (type) {
          case 'writing_desk':
            ctx.fillStyle = light; ctx.fillRect(23, 29, 4, 1); break;
          case 'vocal_booth':
            ctx.fillStyle = frame ? '#ff7161' : '#972c25'; ctx.fillRect(39, 13, 3, 2); break;
          case 'cypher_corner':
          case 'heavy_bag':
            ctx.fillStyle = light;
            ctx.fillRect(42, 8 + frame, 1, 4); ctx.fillRect(40, 11 + frame, 2, 2);
            ctx.fillRect(43, 8 + frame, 2, 1); break;
          case 'beat_station':
          case 'video_lab':
            ctx.fillStyle = frame ? '#bcdfb3' : '#6aa49a'; ctx.fillRect(30, 21, 5, 1); break;
        }
      }
      if (level > 1) {
        for (let i = 0; i < Math.min(4, level - 1); i++) {
          const x = 24 + i * 5;
          ctx.fillStyle = '#765127';
          ctx.fillRect(x, 58, 3, 3);
          ctx.fillStyle = '#ffcb60';
          ctx.fillRect(x, 58, 3, 1);
          ctx.fillRect(x + 1, 57, 1, 3);
        }
      }
      return;
    }
    const grid = buildStationGrid(type, level, active, frame);
    paintGridToContext(ctx, grid, 1, `st|${type}|${level}|${active}|${frame}`, false);
  }, [type, level, active, frame, art]);

  return (
    <canvas
      ref={canvasRef}
      width={64}
      height={64}
      aria-hidden="true"
      className={className ? `pixel block select-none ${className}` : 'pixel block select-none'}
      style={{ width, height, imageRendering: 'pixelated' }}
    />
  );
});

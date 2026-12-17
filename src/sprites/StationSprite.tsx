import { memo, useEffect, useRef, useState } from 'react';
import { useMotionAllowed } from '@/lib/pageActivity';
import { isoStationArt, stationArt, useRoomImage } from './roomArt';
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
const BACKING_W = 128;
const BACKING_H = 112;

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
      fillRect(grid, 4, 15, 24, 3, woodLight);
      fillRect(grid, 4, 18, 24, 3, woodMain);
      drawVLine(grid, 5, 21, 7, woodDark);
      drawVLine(grid, 26, 21, 7, woodDark);
      drawVLine(grid, 8, 21, 5, woodDark);
      drawVLine(grid, 23, 21, 5, woodDark);
      const chairCol = clampedLevel >= 3 ? '#3cc4b8' : '#d8d2c8';
      fillRect(grid, 13, 21, 6, 3, chairCol);
      drawVLine(grid, 13, 24, 4, '#5c5570');
      drawVLine(grid, 18, 24, 4, '#5c5570');
      fillRect(grid, 11, 13, 8, 3, '#f6ecd8');
      drawVLine(grid, 15, 13, 3, '#b3a6c9');
      setPx(grid, 12, 14, '#2c2442');
      setPx(grid, 17, 14, '#2c2442');
      setPx(grid, 20, 14, '#f2b632');
      drawVLine(grid, 7, 10, 5, metal);
      fillRect(grid, 6, 8, 4, 3, clampedLevel >= 3 ? '#f2b632' : '#e8384f');
      if (active) {
        setPx(grid, 8, 11, '#fff6e8');
        setPx(grid, 9, 12, '#f2b632');
      }
      fillRect(grid, 22, 11, 5, 4, '#e8384f');
      drawHLine(grid, 22, 12, 5, '#3cc4b8');
      if (clampedLevel >= 2) fillRect(grid, 22, 9, 4, 2, '#f2b632');
      break;
    }

    case 'vocal_booth': {
      fillRect(grid, 5, 5, 22, 23, '#241d38');
      fillRect(grid, 7, 7, 18, 19, '#1a1426');
      for (let fy = 8; fy <= 17; fy += 2) {
        for (let fx = 8; fx <= 23; fx += 2) {
          setPx(grid, fx, fy, clampedLevel >= 3 ? '#3a3056' : '#2c2442');
        }
      }
      fillRect(grid, 9, 9, 14, 7, '#1f2b3d');
      drawHLine(grid, 10, 10, 4, '#3cc4b8');
      drawVLine(grid, 16, 13, 12, metal);
      fillRect(grid, 13, 25, 7, 2, metalDark);
      fillRect(grid, 15, 11, 3, 3, clampedLevel >= 4 ? '#f2b632' : '#d8d2c8');
      if (clampedLevel >= 2) {
        fillRect(grid, 12, 12, 2, 2, '#14101f');
        setPx(grid, 12, 12, '#5c5570');
      }
      fillRect(grid, 11, 4, 10, 3, '#14101f');
      fillRect(grid, 12, 5, 8, 1, active ? (animStep === 0 ? '#e8384f' : '#f2b632') : '#4d465e');
      break;
    }

    case 'cypher_corner': {
      fillRect(grid, 4, 18, 24, 10, '#315b51');
      for (let y = 20; y < 28; y += 2) {
        drawHLine(grid, 5, y, 22, '#477969');
        setPx(grid, 4, y, '#d6b27a');
        setPx(grid, 27, y, '#d6b27a');
      }
      drawHLine(grid, 5, 19, 22, '#e6b963');
      drawHLine(grid, 10, 22, 12, '#f2b632');
      drawHLine(grid, 10, 25, 12, '#f2b632');
      setPx(grid, 9, 23, '#3cc4b8');
      setPx(grid, 22, 23, '#3cc4b8');
      fillRect(grid, 6, 11, 9, 10, '#1f1930');
      fillRect(grid, 7, 12, 7, 8, '#6d6653');
      drawHLine(grid, 8, 12, 3, '#efd798');
      setPx(grid, 13, 12, '#df9a55');
      fillRect(grid, 8, 14, 5, 5, '#14101f');
      fillRect(grid, 9, 15, 3, 3, active && animStep === 1 ? '#f2b632' : '#5c5570');
      setPx(grid, 10, 16, active ? '#e8384f' : '#3a3056');
      if (clampedLevel >= 3) {
        fillRect(grid, 17, 13, 8, 8, '#1f1930');
        fillRect(grid, 19, 15, 4, 4, active && animStep === 0 ? '#3cc4b8' : '#4d465e');
      }
      drawVLine(grid, 16, 10, 10, metal);
      setPx(grid, 16, 9, '#f2b632');
      if (active) {
        setPx(grid, 11, 8, '#3cc4b8');
        setPx(grid, 13, 7, '#f2b632');
      }
      break;
    }

    case 'heavy_bag': {
      fillRect(grid, 8, 4, 16, 3, metalDark);
      drawHLine(grid, 9, 5, 14, metal);
      drawVLine(grid, 9, 7, 21, metalDark);
      drawVLine(grid, 22, 7, 21, metalDark);
      fillRect(grid, 7, 27, 5, 2, metal);
      fillRect(grid, 20, 27, 5, 2, metal);
      const swing = active && animStep === 1 ? 1 : 0;
      drawVLine(grid, 15 + swing, 7, 3, '#d8d2c8');
      const bagCol = clampedLevel >= 4 ? '#f2b632' : '#e8384f';
      const bagShade = clampedLevel >= 4 ? '#b9831a' : '#962235';
      fillRect(grid, 12 + swing, 10, 7, 13, bagCol);
      drawVLine(grid, 12 + swing, 10, 13, bagShade);
      drawHLine(grid, 12 + swing, 13, 7, '#f6ecd8');
      if (clampedLevel >= 2) drawHLine(grid, 12 + swing, 19, 7, '#14101f');
      if (active && animStep === 1) {
        setPx(grid, 20, 15, '#fff6e8');
        setPx(grid, 21, 14, '#f2b632');
      }
      break;
    }

    case 'video_lab': {
      fillRect(grid, 4, 17, 24, 4, woodMain);
      drawHLine(grid, 4, 17, 24, woodLight);
      drawVLine(grid, 6, 21, 7, woodDark);
      drawVLine(grid, 25, 21, 7, woodDark);
      fillRect(grid, 10, 9, 11, 8, '#1f1930');
      fillRect(grid, 11, 10, 9, 6, screen);
      drawHLine(grid, 12, 13, 7, '#e8384f');
      fillRect(grid, 14, 17, 3, 1, metal);
      if (clampedLevel >= 3) {
        fillRect(grid, 21, 10, 6, 6, '#1f1930');
        fillRect(grid, 22, 11, 4, 4, active ? '#f2b632' : '#2c2442');
      }
      drawVLine(grid, 7, 12, 14, metal);
      fillRect(grid, 5, 6, 5, 5, active ? '#fff6e8' : '#9a92ad');
      fillRect(grid, 6, 7, 3, 3, '#1f1930');
      if (active) setPx(grid, 7, 8, '#f2b632');
      break;
    }

    case 'beat_station': {
      fillRect(grid, 4, 16, 24, 4, woodMain);
      drawHLine(grid, 4, 16, 24, woodLight);
      drawVLine(grid, 6, 20, 8, woodDark);
      drawVLine(grid, 25, 20, 8, woodDark);
      fillRect(grid, 7, 11, 10, 5, '#d8d2c8');
      fillRect(grid, 8, 12, 4, 3, '#1f1930');
      const padOn = active ? (animStep === 0 ? '#f2b632' : '#3cc4b8') : '#5c5570';
      setPx(grid, 9, 13, padOn);
      setPx(grid, 10, 12, '#e8384f');
      setPx(grid, 11, 13, padOn);
      fillRect(grid, 13, 12, 3, 2, screen);
      fillRect(grid, 18, 12, 8, 4, '#2c2442');
      fillRect(grid, 19, 12, 5, 3, '#14101f');
      setPx(grid, 21, 13, active && animStep === 1 ? '#f2b632' : '#e8384f');
      fillRect(grid, 10, 21, 12, 6, '#b84a39');
      for (let rx = 12; rx <= 20; rx += 2) {
        drawVLine(grid, rx, 20, 3, rx % 4 === 0 ? '#f2b632' : '#3cc4b8');
      }
      break;
    }

    case 'lounge': {
      fillRect(grid, 5, 13, 22, 11, '#b84a39');
      fillRect(grid, 7, 15, 18, 6, '#e8384f');
      fillRect(grid, 5, 24, 3, 3, woodDark);
      fillRect(grid, 24, 24, 3, 3, woodDark);
      break;
    }

    case 'merch_shelf':
    default: {
      fillRect(grid, 6, 7, 20, 20, woodMain);
      fillRect(grid, 8, 9, 16, 16, '#1f1930');
      fillRect(grid, 10, 11, 5, 5, '#f2b632');
      fillRect(grid, 17, 11, 5, 5, '#3cc4b8');
      fillRect(grid, 10, 18, 12, 4, '#e8384f');
      break;
    }
  }

  for (let i = 0; i < clampedLevel; i++) {
    setPx(grid, 10 + i * 3, 29, i === clampedLevel - 1 && active ? hot : accent);
    setPx(grid, 11 + i * 3, 29, accent);
  }

  const cabinet = createGrid(64, 64);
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
 * Kairosoft-style studio station sprite preview for catalogs & panels.
 * Prefers the native 2:1 isometric PNG (`isoStationArt`), falling back to `stationArt`
 * and finally the procedural pixel cabinet.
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
  const art = useRoomImage(isoStationArt(type), stationArt(type));
  const width = Math.round(STATION_W * safeScale * 1.15);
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

    ctx.clearRect(0, 0, BACKING_W, BACKING_H);
    ctx.imageSmoothingEnabled = false;

    if (art) {
      // Reserve bottom strip for upgrade stars and slight top headroom for active pulse notes.
      const availW = BACKING_W - 8;
      const availH = BACKING_H - 18;
      const factor = Math.min(availW / art.width, availH / art.height);
      const dw = Math.round(art.width * factor);
      const dh = Math.round(art.height * factor);
      const dx = Math.round((BACKING_W - dw) / 2);
      const dy = Math.round(BACKING_H - (level > 1 ? 14 : 6) - dh);

      ctx.drawImage(art, dx, dy, dw, dh);

      if (active) {
        const pulse = frame % 2 === 1;
        const glowColor = type === 'vocal_booth'
          ? (pulse ? '#ff645c' : '#a82824')
          : type === 'beat_station' || type === 'video_lab'
            ? (pulse ? '#6ef2e4' : '#148f82')
            : (pulse ? '#ffe07a' : '#ffbe2e');
        const nx = dx + dw - 18;
        const ny = Math.max(4, dy + 2 + (pulse ? -2 : 0));
        ctx.fillStyle = '#2a1d15';
        ctx.fillRect(nx - 2, ny - 2, 12, 14);
        ctx.fillStyle = glowColor;
        ctx.fillRect(nx + 2, ny, 4, 10);
        ctx.fillRect(nx, ny + 6, 4, 4);
        ctx.fillRect(nx + 2, ny, 8, 2);
      }

      if (level > 1) {
        const stars = Math.min(4, level - 1);
        const step = 12;
        const startX = Math.round((BACKING_W - (stars - 1) * step) / 2);
        const sy = BACKING_H - 7;
        for (let i = 0; i < stars; i++) {
          const sx = startX + i * step;
          ctx.fillStyle = '#2a1d15';
          ctx.fillRect(sx - 4, sy - 2, 8, 4);
          ctx.fillRect(sx - 2, sy - 4, 4, 8);
          ctx.fillStyle = '#ffbe2e';
          ctx.fillRect(sx - 2, sy - 2, 4, 4);
          ctx.fillStyle = '#fff9d6';
          ctx.fillRect(sx - 1, sy - 2, 2, 2);
        }
      }
      return;
    }

    const grid = buildStationGrid(type, level, active, frame);
    ctx.save();
    ctx.translate(0, -8);
    paintGridToContext(ctx, grid, 2, `st|${type}|${level}|${active}|${frame}`, false);
    ctx.restore();
  }, [type, level, active, frame, art]);

  return (
    <canvas
      ref={canvasRef}
      width={BACKING_W}
      height={BACKING_H}
      aria-hidden="true"
      className={className ? `pixel block select-none ${className}` : 'pixel block select-none'}
      style={{ width, height, imageRendering: 'pixelated' }}
    />
  );
});

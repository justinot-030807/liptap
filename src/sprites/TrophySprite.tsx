import { trophyArt, useRoomImage } from './roomArt';
import { useEffect, useRef } from 'react';
import { OUTLINE_COLOR } from '@/assets/palettes';
import type { TrophyDef } from '@/types/game';
import type { TrophySpriteProps } from '@/types/media';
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

const TROPHY_SIZE = 32;
const trophyCache = new Map<string, PixelGrid>();

function buildTrophyGrid(sprite: TrophyDef['sprite'], locked: boolean): PixelGrid {
  const key = `${sprite}|${locked ? 'L' : 'U'}`;
  const cached = trophyCache.get(key);
  if (cached) return cached;

  const grid = createGrid(TROPHY_SIZE, TROPHY_SIZE);

  switch (sprite) {
    case 'plaque': {
      // Slightly crooked wooden barangay plaque with gold plate
      fillRect(grid, 7, 5, 18, 22, '#7b4f2b');
      drawVLine(grid, 7, 5, 22, '#5a361a');
      drawHLine(grid, 8, 5, 17, '#9e6b3f');
      fillRect(grid, 9, 8, 14, 16, '#653e20');
      // Brass nameplate & tiny engraved mic
      fillRect(grid, 11, 10, 10, 6, '#f2b632');
      drawHLine(grid, 12, 11, 8, '#fff6e8');
      fillRect(grid, 11, 18, 10, 4, '#b9831a');
      drawHLine(grid, 12, 19, 8, '#f2b632');
      setPx(grid, 9, 6, '#f2b632');
      break;
    }

    case 'mic_bronze': {
      // Heavy cast bronze dynamic mic on dark pedestal
      fillRect(grid, 10, 23, 12, 4, '#2c2442');
      fillRect(grid, 11, 22, 10, 2, '#b86c39');
      drawVLine(grid, 15, 13, 9, '#8c4b22');
      drawVLine(grid, 16, 13, 9, '#b86c39');
      fillRect(grid, 12, 6, 8, 7, '#b86c39');
      fillRect(grid, 13, 5, 6, 8, '#d48752');
      drawHLine(grid, 12, 9, 8, '#6e3818');
      setPx(grid, 14, 6, '#f6ecd8');
      break;
    }

    case 'mic_silver': {
      // Dos Por Dos Twin Mics crossed in an X!
      // Left-leaning mic
      for (let i = 0; i < 12; i++) {
        setPx(grid, 9 + i, 9 + i, '#9a92ad');
        setPx(grid, 10 + i, 9 + i, '#d8d2c8');
      }
      fillRect(grid, 7, 6, 4, 4, '#f6ecd8');
      setPx(grid, 8, 7, '#3cc4b8');
      // Right-leaning mic
      for (let i = 0; i < 12; i++) {
        setPx(grid, 22 - i, 9 + i, '#9a92ad');
        setPx(grid, 21 - i, 9 + i, '#d8d2c8');
      }
      fillRect(grid, 21, 6, 4, 4, '#f6ecd8');
      setPx(grid, 22, 7, '#e8384f');
      // Marble base
      fillRect(grid, 9, 23, 14, 4, '#2c2442');
      drawHLine(grid, 10, 23, 12, '#d8d2c8');
      break;
    }

    case 'mic_gold': {
      // Gold mic on black marble pedestal with gleam
      fillRect(grid, 9, 23, 14, 4, '#1f1930');
      drawHLine(grid, 10, 23, 12, '#f2b632');
      fillRect(grid, 14, 13, 4, 10, '#b9831a');
      drawVLine(grid, 15, 13, 10, '#f2b632');
      fillRect(grid, 12, 5, 8, 8, '#f2b632');
      fillRect(grid, 13, 4, 6, 9, '#ffd666');
      drawHLine(grid, 12, 9, 8, '#b9831a');
      setPx(grid, 14, 5, '#fff6e8');
      setPx(grid, 8, 8, '#fff6e8');
      setPx(grid, 23, 7, '#f2b632');
      break;
    }

    case 'belt': {
      // Isabuhay Championship Belt
      fillRect(grid, 3, 13, 26, 7, '#241d38');
      drawHLine(grid, 3, 14, 26, '#3a3056');
      // Side gold plates
      fillRect(grid, 5, 13, 4, 7, '#b9831a');
      fillRect(grid, 23, 13, 4, 7, '#b9831a');
      setPx(grid, 6, 16, '#e8384f');
      setPx(grid, 24, 16, '#3cc4b8');
      // Center giant gold championship plate
      fillRect(grid, 10, 9, 12, 14, '#b9831a');
      fillRect(grid, 11, 10, 10, 12, '#f2b632');
      fillRect(grid, 13, 12, 6, 8, '#fff6e8');
      fillRect(grid, 14, 13, 4, 6, '#e8384f');
      setPx(grid, 15, 15, '#f2b632');
      break;
    }

    case 'chain': {
      // Iced-out championship medallion chain
      for (let i = 0; i < 6; i++) {
        setPx(grid, 9 + i, 5 + i * 2, '#f2b632');
        setPx(grid, 22 - i, 5 + i * 2, '#f2b632');
        setPx(grid, 10 + i, 5 + i * 2, '#fff6e8');
        setPx(grid, 21 - i, 5 + i * 2, '#b9831a');
      }
      // Pendant medallion
      fillRect(grid, 11, 16, 10, 10, '#f2b632');
      fillRect(grid, 12, 17, 8, 8, '#b9831a');
      fillRect(grid, 13, 18, 6, 6, '#3cc4b8');
      fillRect(grid, 15, 20, 2, 2, '#fff6e8');
      break;
    }
  }

  if (locked) {
    // Convert every opaque pixel into a clean night-plum silhouette
    for (let y = 0; y < TROPHY_SIZE; y++) {
      for (let x = 0; x < TROPHY_SIZE; x++) {
        if (grid[y]?.[x] !== null) {
          grid[y]![x] = (x + y) % 3 === 0 ? '#2c2442' : '#1f1930';
        }
      }
    }
  }

  const outlined = applyOutline(grid, locked ? '#3a3056' : OUTLINE_COLOR);
  trophyCache.set(key, outlined);
  return outlined;
}

/**
 * Crisp 32x32 pixel-art trophy plate renderer (`plaque`, `mic_bronze`, `mic_silver`,
 * `mic_gold`, `belt`, `chain`) with silhouette mode when `locked`.
 */
export function TrophySprite({
  sprite,
  scale = 2,
  locked = false,
  className,
}: TrophySpriteProps) {
  const art = useRoomImage(trophyArt(sprite));
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const safeScale = Math.max(1, Math.round(scale));
  const size = TROPHY_SIZE * safeScale;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const grid = buildTrophyGrid(sprite, locked);
    paintGridToContext(ctx, grid, safeScale, `tr|${sprite}|${locked ? 1 : 0}`, false);
  }, [sprite, locked, safeScale, art]);

  if (art) return (
    <span className="trophy-enamel" style={{width: size, height: size}}>
      <img src={art.src} alt="" className={locked ? 'pixel trophy-locked' : 'pixel'} />
      {!locked && <span className="trophy-glint" style={{maskImage: 'url("' + art.src + '")'}} />}
    </span>
  );
  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      aria-hidden="true"
      className={className ? `pixel block select-none ${className}` : 'pixel block select-none'}
      style={{ width: size, height: size, imageRendering: 'pixelated' }}
    />
  );
}

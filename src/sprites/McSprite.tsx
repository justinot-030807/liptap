import { memo, useEffect, useRef } from 'react';
import { useMotionAllowed } from '@/lib/pageActivity';
import type { IsoDir, McSpriteProps } from '@/types/media';
import {
  MC_GRID_H,
  MC_GRID_W,
  buildMcSpriteGrid,
  getMcFrameCount,
  getMcFrameKey,
} from './mcComposer';
import { paintGridToContext } from './pixelGrid';

const FRAME_MS: Record<NonNullable<McSpriteProps['anim']>, number> = {
  idle: 320,
  walk: 150,
  train: 220,
  rap: 140,
  choke: 240,
  hype: 150,
};

/**
 * Deterministic Canvas 2D Kairosoft-style chibi MC renderer (32x40 logical px).
 * Supports 4 isometric directions (`se`/`sw`/`ne`/`nw`), integer scaling, and
 * optional grounded pixel-ellipse shadow.
 */
export const McSprite = memo(function McSprite({
  appearance,
  anim = 'idle',
  scale = 3,
  facing = 'right',
  dir,
  station,
  shadow = false,
  className,
}: McSpriteProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const safeScale = Math.max(1, Math.round(scale));
  const width = MC_GRID_W * safeScale;
  const height = MC_GRID_H * safeScale;
  const resolvedDir: IsoDir = dir ?? (facing === 'left' ? 'sw' : 'se');
  const motion = useMotionAllowed();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const count = getMcFrameCount(anim);
    let frame = Math.abs(appearance.seed) % count;
    const draw = () => {
      const grid = buildMcSpriteGrid(appearance, anim, frame, station, resolvedDir);
      const cacheKey = getMcFrameKey(appearance, anim, frame, station, resolvedDir);
      paintGridToContext(ctx, grid, safeScale, cacheKey, false);
      if (!shadow) return;
      const airborne = anim === 'hype' && (frame === 1 || frame === 2);
      const shrink = airborne ? 2 : 0;
      ctx.save();
      ctx.globalCompositeOperation = 'destination-over';
      ctx.scale(safeScale, safeScale);
      ctx.fillStyle = airborne ? 'rgba(42, 29, 21, 0.24)' : 'rgba(42, 29, 21, 0.36)';
      ctx.fillRect(10 + shrink, 36, 12 - shrink * 2, 1);
      ctx.fillRect(8 + shrink, 37, 16 - shrink * 2, 2);
      ctx.fillRect(10 + shrink, 39, 12 - shrink * 2, 1);
      ctx.restore();
    };
    draw();
    if (!motion || count < 2) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      frame = (frame + 1) % count;
      draw();
    }, FRAME_MS[anim]);
    return () => window.clearInterval(timer);
  }, [appearance, anim, motion, safeScale, resolvedDir, station, shadow]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      aria-hidden="true"
      className={className ? `pixel block select-none ${className}` : 'pixel block select-none'}
      style={{ width, height, imageRendering: 'pixelated' }}
    />
  );
});

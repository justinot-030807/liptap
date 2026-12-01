import { memo, useEffect, useRef } from 'react';
import { useMotionAllowed } from '@/lib/pageActivity';
import type { McSpriteProps } from '@/types/media';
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
 * 7-layer deterministic Canvas 2D pixel-art chibi MC renderer (32x40 logical px).
 * Renders every field of `MC['appearance']` with crisp integer scaling.
 */
export const McSprite = memo(function McSprite({
  appearance,
  anim = 'idle',
  scale = 3,
  facing = 'right',
  station,
  shadow = false,
  className,
}: McSpriteProps & { shadow?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const safeScale = Math.max(1, Math.round(scale));
  const width = MC_GRID_W * safeScale;
  const height = MC_GRID_H * safeScale;
  const motion = useMotionAllowed();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const count = getMcFrameCount(anim);
    let frame = Math.abs(appearance.seed) % count;
    const draw = () => {
      const grid = buildMcSpriteGrid(appearance, anim, frame, station);
      const cacheKey = getMcFrameKey(appearance, anim, frame, station);
      paintGridToContext(ctx, grid, safeScale, cacheKey, facing === 'left');
      if (!shadow) return;
      ctx.save();
      ctx.globalCompositeOperation = 'destination-over';
      ctx.scale(safeScale, safeScale);
      ctx.fillStyle = '#422d2366';
      ctx.fillRect(7, 37, 18, 1);
      ctx.fillRect(9, 36, 14, 3);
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
  }, [appearance, anim, motion, safeScale, facing, station, shadow]);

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

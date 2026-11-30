import { useEffect, useRef, useState } from 'react';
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
export function McSprite({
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

  // Stagger initial animation frame deterministically per MC seed
  const [frame, setFrame] = useState<number>(() => Math.abs(appearance.seed) % getMcFrameCount(anim));

  useEffect(() => {
    setFrame(Math.abs(appearance.seed) % getMcFrameCount(anim));
    if (typeof window === 'undefined') return;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    const count = getMcFrameCount(anim);
    const interval = window.setInterval(() => {
      setFrame((prev) => (prev + 1) % count);
    }, FRAME_MS[anim]);

    return () => window.clearInterval(interval);
  }, [anim, appearance.seed]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const grid = buildMcSpriteGrid(appearance, anim, frame, station);
    const cacheKey = getMcFrameKey(appearance, anim, frame, station);
    paintGridToContext(ctx, grid, safeScale, cacheKey, facing === 'left');
    if (shadow) {
      ctx.save();
      ctx.globalCompositeOperation = 'destination-over';
      ctx.scale(safeScale, safeScale);
      ctx.fillStyle = '#422d2366';
      ctx.fillRect(7, 37, 18, 1);
      ctx.fillRect(9, 36, 14, 3);
      ctx.restore();
    }
  }, [appearance, anim, frame, safeScale, facing, station, shadow]);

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
}

import { useEffect, useRef } from 'react';
import type { McSpriteProps } from '@/types/media';
import { buildMcSpriteGrid, getMcFrameKey } from './mcComposer';
import { getCachedOffscreenCanvas } from './pixelGrid';

export function McPortrait({ appearance, anim = 'idle', facing = 'right', scale = 1 }: McSpriteProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    const grid = buildMcSpriteGrid(appearance, anim, 1);
    const art = getCachedOffscreenCanvas(grid, getMcFrameKey(appearance, anim, 1));
    if (!art) return;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = facing === 'left' ? '#dca37c' : '#9ac5a7';
    ctx.fillRect(0, 0, 48, 48);
    ctx.fillStyle = '#fff0bb';
    for (let i = 0; i < 5; i++) ctx.fillRect(i * 6, 0, 2, 18 - i * 3);
    ctx.save();
    if (facing === 'left') { ctx.translate(48, 0); ctx.scale(-1, 1); }
    ctx.drawImage(art, 4, 3, 24, 24, 0, 0, 48, 48);
    ctx.restore();
  }, [appearance, anim, facing]);
  return <canvas ref={ref} width={48} height={48} aria-hidden="true" className="mc-portrait pixel" style={{width: 48 * scale, maxWidth: '100%', height: 'auto'}} />;
}

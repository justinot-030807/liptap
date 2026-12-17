import { memo, useEffect, useRef, useState } from 'react';
import type { IsoDir, McSpriteProps } from '@/types/media';
import { buildMcSpriteGrid, getMcFrameKey } from './mcComposer';
import { getCachedOffscreenCanvas } from './pixelGrid';
import { portraitArt } from './roomArt';

export interface McPortraitProps extends McSpriteProps {
  /** Explicit square display size in CSS pixels (overrides `48 * scale`). */
  size?: number;
}

const CROP_SIZE = 24;
const CROP_X = 4;
const CROP_Y = 4;

/**
 * Framed Kairosoft-style MC bust portrait.
 * Renders shipped 64x64 pixel portrait art when `mcId` matches an asset under
 * `public/assets/art/portraits/<id>.png`, otherwise renders an exact integer
 * 2x/3x/4x crop of the 32x40 `mcComposer` head & shoulders.
 */
export const McPortrait = memo(function McPortrait({
  appearance,
  anim = 'idle',
  facing = 'right',
  dir,
  scale = 1,
  size,
  mcId,
  station,
  className,
}: McPortraitProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  const resolvedDir: IsoDir = dir ?? (facing === 'left' ? 'sw' : 'se');
  const isRivalSide = resolvedDir === 'sw' || resolvedDir === 'nw';
  const displaySize = Math.max(16, Math.round(size ?? 48 * scale));
  const zoom = displaySize >= 96 ? 4 : displaySize > 48 ? 3 : 2;
  const bufSize = CROP_SIZE * zoom;

  const portraitUrl = portraitArt(mcId);
  const showShipped = Boolean(portraitUrl) && failedUrl !== portraitUrl;

  useEffect(() => {
    if (showShipped) return;
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;

    const frame = anim === 'idle' || anim === 'walk' ? 0 : 1;
    const grid = buildMcSpriteGrid(appearance, anim, frame, station, resolvedDir);
    const art = getCachedOffscreenCanvas(
      grid,
      getMcFrameKey(appearance, anim, frame, station, resolvedDir),
    );
    if (!art) return;

    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, bufSize, bufSize);

    // Draw vibrant Kairosoft 3-band backdrop + crisp diagonal shine stripes on the same 24x24 pixel grid
    ctx.save();
    ctx.scale(zoom, zoom);

    const topCol = isRivalSide ? '#eb7f57' : '#3fb5ad';
    const midCol = isRivalSide ? '#f4a272' : '#73cfc6';
    const botCol = isRivalSide ? '#f9c598' : '#a8e6df';
    const stripeCol = isRivalSide ? '#ffe9c9' : '#d6faf5';
    const rimHi = isRivalSide ? 'rgba(255, 251, 240, 0.55)' : 'rgba(255, 253, 245, 0.55)';
    const rimSh = isRivalSide ? 'rgba(158, 48, 30, 0.25)' : 'rgba(12, 92, 84, 0.25)';

    ctx.fillStyle = topCol;
    ctx.fillRect(0, 0, CROP_SIZE, 9);
    ctx.fillStyle = midCol;
    ctx.fillRect(0, 9, CROP_SIZE, 9);
    ctx.fillStyle = botCol;
    ctx.fillRect(0, 18, CROP_SIZE, 6);

    ctx.fillStyle = stripeCol;
    for (let y = 0; y < CROP_SIZE; y++) {
      for (let x = 0; x < CROP_SIZE; x++) {
        const d = x + y;
        if (d === 7 || d === 8 || d === 13 || d === 20 || d === 21 || d === 30) {
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }

    // Center the 24x24 crop cleanly on the chibi head & shoulders (extra headroom for tall/mohawk/beanie/hype)
    const headroomShift =
      (appearance.body === 'tall' || appearance.hair === 'mohawk' || appearance.cap === 'beanie' ? 1 : 0) +
      (anim === 'hype' ? 2 : anim === 'choke' ? -1 : 0);
    const cropY = Math.max(0, Math.min(16, CROP_Y - headroomShift));
    ctx.drawImage(art, CROP_X, cropY, CROP_SIZE, CROP_SIZE, 0, 0, CROP_SIZE, CROP_SIZE);

    // Subtle 1-logical-px glossy inner bevel
    ctx.fillStyle = rimHi;
    ctx.fillRect(0, 0, CROP_SIZE, 1);
    ctx.fillRect(0, 1, 1, CROP_SIZE - 1);
    ctx.fillStyle = rimSh;
    ctx.fillRect(0, CROP_SIZE - 1, CROP_SIZE, 1);
    ctx.fillRect(CROP_SIZE - 1, 0, 1, CROP_SIZE - 1);
    ctx.restore();
  }, [appearance, anim, resolvedDir, station, zoom, bufSize, isRivalSide, showShipped]);

  const mergedClass = className ? `mc-portrait pixel ${className}` : 'mc-portrait pixel';

  if (showShipped && portraitUrl) {
    const bgGradient = isRivalSide
      ? 'linear-gradient(180deg, #eb7f57 0%, #f4a272 52%, #f9c598 100%)'
      : 'linear-gradient(180deg, #3fb5ad 0%, #73cfc6 52%, #a8e6df 100%)';
    const innerRim = isRivalSide ? '#f4a272' : '#73cfc6';
    return (
      <span
        aria-hidden="true"
        className={mergedClass}
        style={{
          position: 'relative',
          display: 'inline-block',
          width: displaySize,
          height: displaySize,
          flexShrink: 0,
          overflow: 'hidden',
          boxSizing: 'border-box',
          border: '2px solid #2a1d15',
          borderRadius: 3,
          background: bgGradient,
          boxShadow: '0 2px 0 #2a1d15',
        }}
      >
        <img
          src={portraitUrl}
          alt=""
          width={displaySize}
          height={displaySize}
          onError={() => setFailedUrl(portraitUrl)}
          style={{
            width: '100%',
            height: '100%',
            display: 'block',
            objectFit: 'cover',
            imageRendering: 'pixelated',
            transform: isRivalSide ? 'scaleX(-1)' : undefined,
          }}
        />
        <span
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            boxShadow: `inset 0 0 0 1px ${innerRim}, inset 0 2px 0 rgba(255, 253, 245, 0.55)`,
          }}
        />
      </span>
    );
  }

  return (
    <canvas
      ref={ref}
      width={bufSize}
      height={bufSize}
      aria-hidden="true"
      className={mergedClass}
      style={{
        width: displaySize,
        height: displaySize,
        maxWidth: '100%',
        flexShrink: 0,
        display: 'block',
        boxSizing: 'border-box',
        border: '2px solid #2a1d15',
        borderRadius: 3,
        boxShadow: '0 2px 0 #2a1d15',
        imageRendering: 'pixelated',
      }}
    />
  );
});

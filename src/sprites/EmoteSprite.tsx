import { useState } from 'react';
import { EMOTE_FILES, assetUrl } from '@/assets/palettes';
import type { EmoteKind, EmoteSpriteProps } from '@/types/media';

const FALLBACK_COLORS: Record<EmoteKind, { bg: string; glyph: string }> = {
  bars:     { bg: '#3cc4b8', glyph: '=' },
  idea:     { bg: '#f2b632', glyph: '!' },
  star:     { bg: '#f2b632', glyph: '*' },
  anger:    { bg: '#e8384f', glyph: '#' },
  laugh:    { bg: '#6fd36a', glyph: ':D' },
  music:    { bg: '#3cc4b8', glyph: '♪' },
  cash:     { bg: '#f2b632', glyph: '₱' },
  drop:     { bg: '#3cc4b8', glyph: '~' },
  sleep:    { bg: '#b3a6c9', glyph: 'Z' },
  question: { bg: '#f29a32', glyph: '?' },
};

/**
 * Renders CC0 Kenney 16x16 pixel emote PNGs with pixelated nearest-neighbor scaling
 * and an automatic pixel-styled fallback badge if offline/unloaded.
 */
export function EmoteSprite({ kind, scale = 2, className }: EmoteSpriteProps) {
  const [failed, setFailed] = useState(false);
  const safeScale = Math.max(1, Math.round(scale));
  const size = 16 * safeScale;
  const src = assetUrl(EMOTE_FILES[kind]);
  const fallback = FALLBACK_COLORS[kind];

  if (failed) {
    return (
      <span
        aria-hidden="true"
        className={
          className
            ? `inline-flex items-center justify-center border border-[#14101f] font-bold leading-none select-none ${className}`
            : 'inline-flex items-center justify-center border border-[#14101f] font-bold leading-none select-none'
        }
        style={{
          width: size,
          height: size,
          backgroundColor: fallback.bg,
          color: '#14101f',
          fontSize: Math.max(10, Math.round(size * 0.55)),
        }}
      >
        {fallback.glyph}
      </span>
    );
  }

  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      draggable={false}
      onError={() => setFailed(true)}
      className={className ? `pixel block select-none ${className}` : 'pixel block select-none'}
      style={{ width: size, height: size, imageRendering: 'pixelated' }}
    />
  );
}

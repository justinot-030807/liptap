import type { PaletteKey, SkinTone } from '@/types/game';
import type { EmoteKind } from '@/types/media';

export const OUTLINE_COLOR = '#14101f';

export interface ShadeRamp {
  base: string;
  shadow: string;
  highlight: string;
}

export interface PaletteRamp {
  primary: string;
  secondary: string;
  trim: string;
}

/** Six Filipino & mixed skin tone ramps (base, shadow, highlight). */
export const SKIN_RAMPS: Record<SkinTone, ShadeRamp> = {
  kayumanggi_light: { base: '#d8a47f', shadow: '#b57c58', highlight: '#efc3a2' },
  kayumanggi:       { base: '#be845c', shadow: '#965f3d', highlight: '#d8a079' },
  morena:           { base: '#9d6744', shadow: '#77472a', highlight: '#ba825d' },
  moreno_deep:      { base: '#78492e', shadow: '#552f1b', highlight: '#946143' },
  mestizo:          { base: '#ebc3a7', shadow: '#c79779', highlight: '#fae0cb' },
  tan:              { base: '#c98e5b', shadow: '#9e683b', highlight: '#e0ab7b' },
};

/** Ten LIPTAP night-court palette ramps aligned to `src/index.css`. */
export const PALETTE_RAMPS: Record<PaletteKey, PaletteRamp> = {
  jeepney:        { primary: '#3cc4b8', secondary: '#f2b632', trim: '#e8384f' },
  sari_sari:      { primary: '#e8384f', secondary: '#f6ecd8', trim: '#3cc4b8' },
  barangay_night: { primary: '#2c2442', secondary: '#f2b632', trim: '#f6ecd8' },
  manila_bay:     { primary: '#f29a32', secondary: '#e8384f', trim: '#1f1930' },
  mango:          { primary: '#f2b632', secondary: '#6fd36a', trim: '#14101f' },
  tondo_rust:     { primary: '#b84a39', secondary: '#d8a47f', trim: '#f2b632' },
  cebu_sea:       { primary: '#2d8fa5', secondary: '#f6ecd8', trim: '#f2b632' },
  mindanao_gold:  { primary: '#d49b27', secondary: '#1f1930', trim: '#6fd36a' },
  monochrome:     { primary: '#d8d2c8', secondary: '#4d465e', trim: '#14101f' },
  crimson_gold:   { primary: '#e8384f', secondary: '#f2b632', trim: '#14101f' },
};

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) return [0x3a, 0x30, 0x56];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function toHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((c) => c.toString(16).padStart(2, '0'))
      .join('')
  );
}

/** Blend two hex colors (`t = 0` returns `hexA`, `t = 1` returns `hexB`). */
export function blendHex(hexA: string, hexB: string, t: number): string {
  const [r1, g1, b1] = parseHex(hexA);
  const [r2, g2, b2] = parseHex(hexB);
  return toHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

/** Derive cohesive pixel-art shadow & highlight ramp from an arbitrary base hex. */
export function deriveShadeRamp(baseHex: string): ShadeRamp {
  return {
    base: baseHex,
    shadow: blendHex(baseHex, '#14101f', 0.34),
    highlight: blendHex(baseHex, '#f6ecd8', 0.28),
  };
}

/** Resolve a `public/` asset path relative to Vite's `BASE_URL` (`./` for GitHub Pages). */
export function assetUrl(relativePath: string): string {
  const rawBase = typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL ? import.meta.env.BASE_URL : './';
  const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  const cleanRel = relativePath.replace(/^\/+/, '');
  return `${base}${cleanRel}`;
}

/** Verified CC0 Kenney 16x16 Emote Pack file paths. */
export const EMOTE_FILES: Record<EmoteKind, string> = {
  bars: 'assets/sprites/emotes/emote_bars.png',
  idea: 'assets/sprites/emotes/emote_idea.png',
  star: 'assets/sprites/emotes/emote_star.png',
  anger: 'assets/sprites/emotes/emote_anger.png',
  laugh: 'assets/sprites/emotes/emote_laugh.png',
  music: 'assets/sprites/emotes/emote_music.png',
  cash: 'assets/sprites/emotes/emote_cash.png',
  drop: 'assets/sprites/emotes/emote_drop.png',
  sleep: 'assets/sprites/emotes/emote_sleep.png',
  question: 'assets/sprites/emotes/emote_question.png',
};

/** Verified CC0 WAV paths from `wyzowl/sfx-kit` & `Calinou/kenney-interface-sounds`. */
export const SFX_FILES = {
  click: 'assets/sfx/click.wav',
  confirm: 'assets/sfx/confirm.wav',
  error: 'assets/sfx/error.wav',
  roundBell: 'assets/sfx/round-bell.wav',
  scratch: 'assets/sfx/scratch.wav',
  cashRegister: 'assets/sfx/cash-register.wav',
  coinDrop: 'assets/sfx/coin-drop.wav',
  crowdPop: 'assets/sfx/crowd-pop.wav',
  crowdRoar: 'assets/sfx/crowd-roar.wav',
  popper: 'assets/sfx/popper.wav',
  sub808Short: 'assets/sfx/808-short.wav',
  sub808Medium: 'assets/sfx/808-medium.wav',
  boomHit: 'assets/sfx/boom-hit.wav',
  deflate: 'assets/sfx/deflate.wav',
  alert: 'assets/sfx/alert.wav',
  fanfare: 'assets/sfx/fanfare.wav',
  sparkle: 'assets/sfx/sparkle.wav',
} as const;

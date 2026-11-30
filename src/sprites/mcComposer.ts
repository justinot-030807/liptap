import {
  PALETTE_RAMPS,
  SKIN_RAMPS,
  blendHex,
  deriveShadeRamp,
  type PaletteRamp,
  type ShadeRamp,
} from '@/assets/palettes';
import { createRng } from '@/lib/rng';
import type {
  AccessoryStyle,
  Appearance,
  BodyType,
  MicStyle,
  StationType,
  TopStyle,
} from '@/types/game';
import type { McAnimState } from '@/types/media';
import {
  applyOutline,
  blitGrid,
  createGrid,
  drawHLine,
  drawVLine,
  fillRect,
  setPx,
  type PixelGrid,
} from './pixelGrid';

export const MC_GRID_W = 32;
export const MC_GRID_H = 40;

const gridCache = new Map<string, PixelGrid>();
const MAX_GRID_CACHE = 800;

interface BodyMetrics {
  headOffsetY: number;
  torsoX: number;
  torsoW: number;
  torsoTop: number;
  torsoBottom: number;
  legHeight: number;
}

const BODY_METRICS: Record<BodyType, BodyMetrics> = {
  slim:    { headOffsetY: 0, torsoX: 9, torsoW: 6,  torsoTop: 15, torsoBottom: 22, legHeight: 5 },
  regular: { headOffsetY: 0, torsoX: 8, torsoW: 8,  torsoTop: 15, torsoBottom: 22, legHeight: 5 },
  stocky:  { headOffsetY: 0, torsoX: 7, torsoW: 10, torsoTop: 15, torsoBottom: 22, legHeight: 5 },
  tall:    { headOffsetY: -1, torsoX: 8, torsoW: 8, torsoTop: 14, torsoBottom: 21, legHeight: 6 },
};

const MIC_COLORS: Record<MicStyle, { head: string; highlight: string; body: string; accent: string }> = {
  classic:  { head: '#9a92ad', highlight: '#f6ecd8', body: '#2c2442', accent: '#5c5570' },
  gold:     { head: '#f2b632', highlight: '#fff6e8', body: '#b9831a', accent: '#f2b632' },
  wireless: { head: '#3a3056', highlight: '#6c628a', body: '#1f1930', accent: '#3cc4b8' },
  vintage:  { head: '#d8d2c8', highlight: '#ffffff', body: '#7c748f', accent: '#e8384f' },
  taped:    { head: '#867e99', highlight: '#d8d2c8', body: '#2c2442', accent: '#f6ecd8' },
};

/** Compute number of frames in an animation cycle. */
export function getMcFrameCount(anim: McAnimState): number {
  switch (anim) {
    case 'idle':
      return 4;
    case 'walk':
      return 4;
    case 'train':
      return 4;
    case 'rap':
      return 4;
    case 'choke':
      return 4;
    case 'hype':
      return 4;
  }
}

/** Deterministic serialized cache key for an MC frame. */
export function getMcFrameKey(
  appearance: Appearance,
  anim: McAnimState,
  frame: number,
  station?: StationType,
): string {
  return [
    appearance.seed,
    appearance.skin,
    appearance.body,
    appearance.top,
    appearance.topColor,
    appearance.hair,
    appearance.hairColor,
    appearance.cap,
    appearance.capColor,
    appearance.shades,
    appearance.mic,
    appearance.accessory,
    appearance.palette,
    anim,
    station ?? '',
    frame,
  ].join('|');
}

function drawLegsAndShoes(
  grid: PixelGrid,
  metrics: BodyMetrics,
  anim: McAnimState,
  frame: number,
  palette: PaletteRamp,
  pantsColor: string,
  pantsShadow: string,
  shoeTop: string,
  bounceY: number,
): void {
  const legTop = metrics.torsoBottom + 1 + bounceY;
  const legH = metrics.legHeight;
  const cx = 12;
  const hipW = metrics.torsoW >= 10 ? 8 : 6;
  const leftX = cx - Math.floor(hipW / 2);
  const rightX = cx + 1;
  const legW = hipW >= 8 ? 3 : 2;

  let leftDy = 0;
  let rightDy = 0;
  let leftDx = 0;
  let rightDx = 0;

  if (anim === 'walk') {
    if (frame === 1) {
      leftDx = -1;
      rightDx = 1;
      rightDy = -1;
    } else if (frame === 3) {
      leftDx = 1;
      rightDx = -1;
      leftDy = -1;
    }
  } else if (anim === 'hype' && (frame === 1 || frame === 2)) {
    leftDy = -1;
    rightDy = -1;
  }

  // Waistband
  fillRect(grid, leftX, legTop, hipW, 2, pantsShadow);
  fillRect(grid, leftX + 1, legTop, hipW - 2, 1, pantsColor);

  // Left & Right pant legs
  fillRect(grid, leftX + leftDx, legTop + 1 + leftDy, legW, legH - 1, pantsShadow);
  fillRect(grid, leftX + leftDx, legTop + 1 + leftDy, Math.max(1, legW - 1), legH - 1, pantsColor);

  fillRect(grid, rightX + rightDx, legTop + 1 + rightDy, legW, legH - 1, pantsColor);
  setPx(grid, rightX + rightDx + legW - 1, legTop + 2 + rightDy, pantsShadow);

  // Chunky Kairosoft sneakers (2px tall)
  const shoeY = legTop + legH;
  const leftShoeY = shoeY + leftDy;
  const rightShoeY = shoeY + rightDy;

  fillRect(grid, leftX + leftDx, leftShoeY, legW + 1, 1, shoeTop);
  fillRect(grid, leftX + leftDx, leftShoeY + 1, legW + 1, 1, '#f6ecd8');
  setPx(grid, leftX + leftDx, leftShoeY, palette.trim);

  fillRect(grid, rightX + rightDx, rightShoeY, legW + 1, 1, shoeTop);
  fillRect(grid, rightX + rightDx, rightShoeY + 1, legW + 1, 1, '#f6ecd8');
  setPx(grid, rightX + rightDx + legW, rightShoeY, palette.trim);
}

function drawTop(
  grid: PixelGrid,
  top: TopStyle,
  topRamp: ShadeRamp,
  palette: PaletteRamp,
  skin: ShadeRamp,
  metrics: BodyMetrics,
  bounceY: number,
  accessory: AccessoryStyle,
): void {
  const x = metrics.torsoX;
  const w = metrics.torsoW;
  const y = metrics.torsoTop + bounceY;
  const h = metrics.torsoBottom - metrics.torsoTop + 1;

  // Neck
  fillRect(grid, 10, y - 1, 4, 2, skin.shadow);
  fillRect(grid, 11, y - 1, 2, 1, skin.base);

  // Torso body
  fillRect(grid, x, y, w, h, topRamp.base);
  drawVLine(grid, x, y, h, topRamp.shadow);
  drawHLine(grid, x + 1, y, w - 2, topRamp.highlight);

  switch (top) {
    case 'hoodie': {
      // Hood cowl & pocket + drawstrings
      fillRect(grid, x + 1, y, w - 2, 2, topRamp.shadow);
      drawVLine(grid, 10, y + 1, 2, palette.secondary);
      drawVLine(grid, 13, y + 1, 2, palette.secondary);
      fillRect(grid, x + 1, y + h - 3, w - 2, 2, topRamp.shadow);
      drawHLine(grid, x, y + h - 1, w, topRamp.shadow);
      break;
    }
    case 'oversized_tee': {
      // Wide tee with graphic center emblem
      fillRect(grid, x - 1, y + 1, 1, 3, topRamp.shadow);
      fillRect(grid, x + w, y + 1, 1, 3, topRamp.base);
      fillRect(grid, 10, y + 2, 4, 3, palette.primary);
      setPx(grid, 11, y + 3, palette.secondary);
      setPx(grid, 12, y + 3, palette.secondary);
      break;
    }
    case 'basketball_jersey': {
      // V-neck collar trim + jersey number stripe
      setPx(grid, 10, y, palette.trim);
      setPx(grid, 13, y, palette.trim);
      fillRect(grid, 11, y + 1, 2, 1, palette.trim);
      drawVLine(grid, x, y, h, palette.secondary);
      drawVLine(grid, x + w - 1, y, h, palette.secondary);
      fillRect(grid, 11, y + 3, 2, 3, palette.secondary);
      break;
    }
    case 'sando': {
      // Sleeveless tank straps + bare chest V
      fillRect(grid, 10, y, 4, 2, skin.base);
      drawVLine(grid, x, y, 2, skin.base);
      drawVLine(grid, x + w - 1, y, 2, skin.base);
      drawHLine(grid, x + 1, y + 2, w - 2, palette.trim);
      break;
    }
    case 'bomber': {
      // Zippered jacket + ribbed collar & cuffs + shiny sleeve highlight
      drawVLine(grid, 12, y, h, palette.secondary);
      drawHLine(grid, x, y + h - 1, w, palette.secondary);
      drawHLine(grid, x + 1, y, w - 2, palette.trim);
      break;
    }
    case 'windbreaker': {
      // Color-block diagonal chest chevron
      drawHLine(grid, x, y + 2, w, palette.primary);
      fillRect(grid, x + 1, y + 3, w - 2, 1, palette.secondary);
      drawVLine(grid, 12, y, h, topRamp.shadow);
      break;
    }
    case 'flannel': {
      // Checkered plaid pixels + open front inner tee
      for (let py = 0; py < h; py++) {
        for (let px = 0; px < w; px++) {
          if ((px + py) % 2 === 0) {
            setPx(grid, x + px, y + py, topRamp.shadow);
          } else if (px % 3 === 0) {
            setPx(grid, x + px, y + py, palette.secondary);
          }
        }
      }
      drawVLine(grid, 11, y + 1, h - 1, '#1f1930');
      drawVLine(grid, 12, y + 1, h - 1, '#2c2442');
      break;
    }
    case 'barong_hoodie': {
      // Translucent piña cream base with traditional geometric front embroidery
      fillRect(grid, x + 1, y, w - 2, h, '#f6ecd8');
      drawVLine(grid, 10, y + 1, h - 2, palette.secondary);
      drawVLine(grid, 13, y + 1, h - 2, palette.secondary);
      for (let py = y + 1; py < y + h - 1; py += 2) {
        setPx(grid, 11, py, '#b9831a');
        setPx(grid, 12, py + 1, '#b9831a');
      }
      break;
    }
  }

  // Back arm (left side of sprite)
  const sleeveless = top === 'sando' || top === 'basketball_jersey';
  const sleeveColor = sleeveless ? skin.base : topRamp.shadow;
  fillRect(grid, x - 2, y + 1, 2, 4, sleeveColor);
  setPx(grid, x - 2, y + 5, skin.shadow);
  setPx(grid, x - 1, y + 5, skin.base);
  if (accessory === 'sleeve_tattoo') {
    setPx(grid, x - 2, y + 2, '#2c2442');
    setPx(grid, x - 1, y + 3, '#3a3056');
    setPx(grid, x - 2, y + 4, '#2c2442');
  }
}

function drawAccessories(
  grid: PixelGrid,
  accessory: AccessoryStyle,
  headY: number,
  metrics: BodyMetrics,
  bounceY: number,
  palette: PaletteRamp,
): void {
  const neckY = metrics.torsoTop + bounceY;
  switch (accessory) {
    case 'none':
    case 'grillz':
    case 'sleeve_tattoo':
      break;
    case 'chain': {
      setPx(grid, 10, neckY, '#f2b632');
      setPx(grid, 13, neckY, '#f2b632');
      setPx(grid, 11, neckY + 1, '#f2b632');
      setPx(grid, 12, neckY + 1, '#fff6e8');
      setPx(grid, 11, neckY + 2, '#b9831a');
      break;
    }
    case 'rosary': {
      setPx(grid, 10, neckY, '#d8d2c8');
      setPx(grid, 13, neckY, '#d8d2c8');
      setPx(grid, 11, neckY + 1, '#b3a6c9');
      setPx(grid, 12, neckY + 1, '#d8d2c8');
      drawVLine(grid, 12, neckY + 2, 3, '#f6ecd8');
      drawHLine(grid, 11, neckY + 3, 3, '#d8d2c8');
      break;
    }
    case 'towel': {
      fillRect(grid, 9, neckY - 1, 2, 4, '#f6ecd8');
      fillRect(grid, 13, neckY - 1, 2, 4, '#f6ecd8');
      drawHLine(grid, 10, neckY, 4, '#d8d2c8');
      setPx(grid, 9, neckY + 2, palette.primary);
      setPx(grid, 14, neckY + 2, palette.primary);
      break;
    }
    case 'headphones': {
      // Studio cans resting over ears & headband
      fillRect(grid, 6, headY + 3, 1, 3, '#3a3056');
      setPx(grid, 6, headY + 4, '#3cc4b8');
      fillRect(grid, 17, headY + 3, 1, 3, '#3a3056');
      setPx(grid, 17, headY + 4, '#3cc4b8');
      break;
    }
    case 'notebook': {
      // Rhyme notebook tucked in off-hand (left side)
      const nbX = metrics.torsoX - 3;
      const nbY = neckY + 2;
      fillRect(grid, nbX, nbY, 3, 4, '#f2b632');
      drawVLine(grid, nbX, nbY, 4, '#14101f');
      setPx(grid, nbX + 1, nbY + 1, '#f6ecd8');
      setPx(grid, nbX + 1, nbY + 2, '#f6ecd8');
      break;
    }
    case 'earring': {
      setPx(grid, 6, headY + 5, '#f2b632');
      break;
    }
  }
}

function drawFrontArmAndMic(
  grid: PixelGrid,
  appearance: Appearance,
  skin: ShadeRamp,
  topRamp: ShadeRamp,
  metrics: BodyMetrics,
  anim: McAnimState,
  frame: number,
  bounceY: number,
  station?: StationType,
): void {
  const x = metrics.torsoX + metrics.torsoW;
  const y = metrics.torsoTop + bounceY;
  const sleeveless = appearance.top === 'sando' || appearance.top === 'basketball_jersey';
  const sleeveCol = sleeveless ? skin.base : topRamp.base;
  const micCol = MIC_COLORS[appearance.mic];

  const drawMicAt = (mx: number, my: number, angledUp = true) => {
    // Handle
    drawVLine(grid, mx, my + 1, 3, micCol.body);
    setPx(grid, mx, my + 2, micCol.accent);
    // Ball/grille
    if (appearance.mic === 'vintage') {
      fillRect(grid, mx - 1, my - 1, 3, 2, micCol.head);
      setPx(grid, mx, my - 1, micCol.highlight);
    } else {
      fillRect(grid, mx, my - 1, 2, 2, micCol.head);
      setPx(grid, mx, my - 1, micCol.highlight);
    }
    if (angledUp) {
      setPx(grid, mx, my + 3, micCol.body);
    }
  };

  if (anim === 'rap') {
    // Passionate spitting gesture: mic thrust up near mouth/forward
    const armLift = frame === 1 || frame === 3 ? -1 : 0;
    fillRect(grid, x, y + 1, 2, 2, sleeveCol);
    fillRect(grid, x + 1, y + armLift, 2, 2, skin.base);
    drawMicAt(x + 2, y - 2 + armLift, true);
    return;
  }

  if (anim === 'hype') {
    // Victory arm raised high!
    const air = frame === 1 || frame === 2 ? -1 : 0;
    fillRect(grid, x, y - 1 + air, 2, 3, sleeveCol);
    fillRect(grid, x + 1, y - 3 + air, 2, 2, skin.base);
    drawMicAt(x + 1, y - 5 + air, true);
    return;
  }

  if (anim === 'choke') {
    // Drooped arm holding mic low
    fillRect(grid, x, y + 2, 2, 3, sleeveCol);
    fillRect(grid, x, y + 5, 2, 1, skin.base);
    drawMicAt(x + 1, y + 5, false);
    return;
  }

  if (anim === 'train') {
    if (station === 'heavy_bag') {
      // Boxing glove jab/cross!
      const punch = frame % 2 === 0 ? 3 : 1;
      fillRect(grid, x, y + 1, punch + 1, 2, skin.base);
      fillRect(grid, x + punch, y, 3, 3, '#e8384f');
      setPx(grid, x + punch + 1, y, '#f6ecd8');
      return;
    }
    if (station === 'writing_desk') {
      // Holding pen & scribbling down-up
      const penDy = frame % 2;
      fillRect(grid, x, y + 1, 2, 3, sleeveCol);
      fillRect(grid, x + 1, y + 3 + penDy, 2, 2, skin.base);
      setPx(grid, x + 3, y + 3 + penDy, '#f2b632');
      setPx(grid, x + 3, y + 4 + penDy, '#3cc4b8');
      return;
    }
    if (station === 'beat_station') {
      // Finger drumming on MPC pads
      const tap = frame % 2;
      fillRect(grid, x, y + 1, 2, 3, sleeveCol);
      fillRect(grid, x + 1, y + 3 + tap, 2, 2, skin.base);
      return;
    }
    if (station === 'vocal_booth' || station === 'cypher_corner') {
      const lift = frame % 2 === 1 ? -1 : 0;
      fillRect(grid, x, y + 1, 2, 3, sleeveCol);
      fillRect(grid, x + 1, y + lift, 2, 2, skin.base);
      drawMicAt(x + 2, y - 2 + lift, true);
      return;
    }
    // video_lab or default
    fillRect(grid, x, y + 1, 2, 3, sleeveCol);
    setPx(grid, x + 1, y + 1, skin.base);
    return;
  }

  // Idle & walk default arm + mic held casually
  const walkSwing = anim === 'walk' ? (frame === 1 ? 1 : frame === 3 ? -1 : 0) : 0;
  fillRect(grid, x, y + 1 + walkSwing, 2, 3, sleeveCol);
  fillRect(grid, x, y + 4 + walkSwing, 2, 2, skin.base);
  if (anim === 'idle') {
    drawMicAt(x + 1, y + 3, false);
  }
}

/**
 * Deterministically compose a 32x40 Kairosoft-meets-FlipTop pixel sprite grid
 * across 7 Z-ordered layers with a 1px warm ink pixel outline.
 */
function drawHead(grid: PixelGrid, a: Appearance, anim: McAnimState, frame: number, x: number, y: number) {
  const skin = SKIN_RAMPS[a.skin];
  const hair = deriveShadeRamp(a.hairColor || '#35261d');
  const cap = deriveShadeRamp(a.capColor || PALETTE_RAMPS[a.palette].secondary);
  const ink = '#2b1e16';
  const r = (dx: number, dy: number, w: number, h: number, color: string) =>
    fillRect(grid, x + dx, y + dy, w, h, color);

  r(3, 1, 11, 2, skin.highlight);
  r(1, 3, 15, 9, skin.base);
  r(0, 8, 3, 3, skin.shadow);
  r(2, 12, 13, 2, skin.base);
  r(4, 14, 9, 1, skin.shadow);
  r(2, 11, 2, 2, skin.shadow);
  r(15, 9, 2, 2, skin.highlight);
  r(10, 10, 1, 1, skin.shadow);
  if (a.seed % 3 === 0) r(4, 10, 1, 1, skin.shadow);
  const blink = anim === 'idle' && frame === 3;
  const fierce = anim === 'rap' || anim === 'train';
  for (const eye of [5, 12]) {
    r(eye, 5 + Number(fierce && eye === 5), 3, 1, hair.shadow);
    if (blink || anim === 'hype') {
      r(eye, 8, 3, 1, ink);
      if (!blink) r(eye + 1, 7, 1, 1, ink);
    } else {
      r(eye, 7, 3, anim === 'choke' ? 3 : 2, '#fff8df');
      r(eye + Number(!(frame === 2 && anim === 'walk')), 7, 2, 2, ink);
      r(eye + 2, 7, 1, 1, '#ffe5af');
    }
  }
  r(9, 12, anim === 'hype' ? 5 : 3, anim === 'choke' || anim === 'rap' ? 2 : 1, '#713a36');
  if (anim === 'hype' || (anim === 'rap' && frame % 2)) r(10, 12, 3, 1, a.accessory === 'grillz' ? '#ffce60' : '#fff8df');
  if (a.hair !== 'bald') {
    r(3, 0, 11, 2, hair.base);
    r(1, 2, 15, a.hair === 'buzz' ? 1 : 3, hair.base);
    r(1, 4, 2, a.hair === 'fade' ? 2 : 4, hair.shadow);
    if (a.hair === 'side_part') r(3, 3, 6, 2, hair.highlight);
    if (a.hair === 'mohawk') { r(7,-3,4,5,hair.base); r(8,-4,2,2,hair.highlight); }
    if (['cornrows', 'curly_top', 'dreads'].includes(a.hair)) {
      for (let i = 2; i < 15; i += 3) r(i, a.hair === 'curly_top' ? -1 - i % 2 : 1, 2, a.hair === 'dreads' ? 5 + i % 3 : 3, hair.highlight);
    }
    if (a.hair === 'long_tied' || a.hair === 'mullet') r(-1, 6, 3, a.hair === 'mullet' ? 8 : 5, hair.shadow);
  }
  if (a.cap !== 'none') {
    if (a.cap !== 'headband') {
      r(4, -2, 9, 1, cap.highlight);
      r(2, -1, 13, 2, cap.base);
      r(1, 1, 15, 3, cap.base);
      r(3, 0, 2, 2, cap.highlight);
      if (a.cap === 'snapback' || a.cap === 'fitted') {
        r(11, 0, 2, 2, '#ffe0a5');
        r(12, 2, 2, 1, cap.shadow);
      }
    }
    r(1,3,15,a.cap === 'beanie' ? 3 : 2,cap.shadow);
    if (a.cap === 'snapback' || a.cap === 'fitted') r(11,4,a.cap === 'fitted' ? 7 : 9,2,cap.base);
    if (a.cap === 'bucket') r(-1,4,20,2,cap.base);
    if (a.cap === 'backwards_cap' || a.cap === 'durag') r(-3,4,5,a.cap === 'durag' ? 5 : 2,cap.base);
  }
  if (a.shades !== 'none') {
    r(2,7,14,1,ink);
    for (const lens of [4,11]) {
      r(lens,7,5,a.shades === 'sport_visor' ? 2 : 3,'#35413e');
      r(lens+1,7,a.shades === 'square' ? 2 : 1,1,'#c1e3ce');
      if (a.shades === 'aviator' || a.shades === 'round') r(lens+1,10,3,1,ink);
    }
  }
  if (a.accessory === 'earring') r(1,11,2,2,'#ffcc58');
  if (a.accessory === 'headphones') { r(0,4,2,5,ink); r(-1,8,4,4,'#487b70'); }
  if (anim === 'choke') { r(16,5+frame,1,3,'#72bdb7'); r(15,7+frame,1,1,'#d4f4e7'); }
}

export function buildMcSpriteGrid(
  appearance: Appearance,
  anim: McAnimState = 'idle',
  frame = 0,
  station?: StationType,
): PixelGrid {
  const safeFrame = ((frame % getMcFrameCount(anim)) + getMcFrameCount(anim)) % getMcFrameCount(anim);
  const key = getMcFrameKey(appearance, anim, safeFrame, station);
  const cached = gridCache.get(key);
  if (cached) return cached;

  const figure = createGrid(MC_GRID_W, MC_GRID_H);
  const clothes = createGrid(MC_GRID_W, MC_GRID_H);
  const metrics = BODY_METRICS[appearance.body];
  const palette = PALETTE_RAMPS[appearance.palette];
  const skin = SKIN_RAMPS[appearance.skin];
  const top = deriveShadeRamp(appearance.topColor || palette.primary);
  const pants = blendHex(palette.primary, '#2b2430', 0.7);
  const bounce = anim === 'hype' ? [0,-2,-3,-1][safeFrame]! : Number(safeFrame === 2);
  const lean = anim === 'rap' ? 1 + safeFrame % 2 : 0;
  const shoe = createRng(appearance.seed).chance(0.5) ? palette.trim : '#725449';
  drawLegsAndShoes(clothes, metrics, anim, safeFrame, palette, pants, '#382c32', shoe, bounce);
  drawTop(clothes, appearance.top, top, palette, skin, metrics, bounce, appearance.accessory);
  drawAccessories(clothes, appearance.accessory, 6, metrics, bounce, palette);
  blitGrid(figure, clothes, 4, 7);
  fillRect(figure, 14 + lean, 19 + bounce, 5, 4, skin.shadow);
  drawHead(figure, appearance, anim, safeFrame, 7 + lean,
    6 + bounce + metrics.headOffsetY + (anim === 'choke' ? 2 : 0));
  const hand = createGrid(MC_GRID_W, MC_GRID_H);
  drawFrontArmAndMic(hand, appearance, skin, top, metrics, anim, safeFrame, bounce, station);
  blitGrid(figure, hand, 4 + lean, 7);
  const outlined = applyOutline(figure, '#2b1e16');

  if (gridCache.size >= MAX_GRID_CACHE) {
    const oldest = gridCache.keys().next().value;
    if (oldest !== undefined) gridCache.delete(oldest);
  }
  gridCache.set(key, outlined);
  return outlined;
}

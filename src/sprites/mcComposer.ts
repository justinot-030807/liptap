import {
  OUTLINE_COLOR,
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
  CapStyle,
  HairStyle,
  MicStyle,
  ShadesStyle,
  StationType,
  TopStyle,
} from '@/types/game';
import type { McAnimState } from '@/types/media';
import {
  applyOutline,
  createGrid,
  drawHLine,
  drawVLine,
  fillRect,
  getPx,
  setPx,
  type PixelGrid,
} from './pixelGrid';

export const MC_GRID_W = 24;
export const MC_GRID_H = 32;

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

function drawBackHair(
  grid: PixelGrid,
  hair: HairStyle,
  hairRamp: ShadeRamp,
  headY: number,
  cap: CapStyle,
): void {
  if (hair === 'long_tied') {
    // Low ponytail dropping behind back of head/neck
    fillRect(grid, 5, headY + 3, 2, 7, hairRamp.shadow);
    setPx(grid, 6, headY + 4, hairRamp.base);
    setPx(grid, 6, headY + 6, hairRamp.base);
    setPx(grid, 5, headY + 9, hairRamp.highlight);
  } else if (hair === 'dreads') {
    fillRect(grid, 5, headY + 2, 2, 8, hairRamp.shadow);
    setPx(grid, 6, headY + 3, hairRamp.base);
    setPx(grid, 5, headY + 6, hairRamp.base);
    setPx(grid, 6, headY + 8, hairRamp.base);
    if (cap === 'none' || cap === 'headband') {
      fillRect(grid, 16, headY + 3, 2, 6, hairRamp.shadow);
      setPx(grid, 17, headY + 5, hairRamp.base);
    }
  } else if (hair === 'mullet') {
    fillRect(grid, 6, headY + 4, 2, 6, hairRamp.shadow);
    setPx(grid, 6, headY + 6, hairRamp.base);
  }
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

function drawHeadBase(
  grid: PixelGrid,
  headY: number,
  skin: ShadeRamp,
  slim: boolean,
  freckle: boolean,
): void {
  const x0 = slim ? 8 : 7;
  const w = slim ? 8 : 10;
  // Rounded 8px-tall chibi head
  fillRect(grid, x0 + 1, headY, w - 2, 1, skin.highlight);
  fillRect(grid, x0, headY + 1, w, 6, skin.base);
  fillRect(grid, x0 + 1, headY + 7, w - 2, 1, skin.shadow);
  // Subtle left cheek shading + right temple highlight
  drawVLine(grid, x0, headY + 2, 4, skin.shadow);
  fillRect(grid, x0 + 2, headY + 1, w - 4, 2, skin.highlight);
  // Ears
  setPx(grid, x0 - 1, headY + 4, skin.shadow);
  setPx(grid, x0 + w, headY + 4, skin.base);
  if (freckle) {
    setPx(grid, x0 + 2, headY + 5, skin.shadow);
  }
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

function drawFace(
  grid: PixelGrid,
  headY: number,
  anim: McAnimState,
  frame: number,
  accessory: AccessoryStyle,
): void {
  const eyeY = headY + 4;
  const mouthY = headY + 6;
  const blink = anim === 'idle' && frame === 3;

  if (anim === 'hype') {
    // Happy ^ ^ curved eyes + big grin
    setPx(grid, 10, eyeY, OUTLINE_COLOR);
    setPx(grid, 11, eyeY - 1, OUTLINE_COLOR);
    setPx(grid, 14, eyeY, OUTLINE_COLOR);
    setPx(grid, 15, eyeY - 1, OUTLINE_COLOR);
    fillRect(grid, 11, mouthY, 3, 1, '#f6ecd8');
    if (accessory === 'grillz') {
      setPx(grid, 12, mouthY, '#f2b632');
    }
  } else if (anim === 'choke') {
    // Wide panicked eyes + shaky mouth + falling cyan sweat drop!
    setPx(grid, 10, eyeY - 1, '#ffffff');
    setPx(grid, 10, eyeY, OUTLINE_COLOR);
    setPx(grid, 14, eyeY - 1, '#ffffff');
    setPx(grid, 14, eyeY, OUTLINE_COLOR);
    setPx(grid, 12, mouthY, OUTLINE_COLOR);
    setPx(grid, 13, mouthY, '#7a2b3b');
    const dropY = headY + 2 + (frame % 3);
    setPx(grid, 8, dropY, '#3cc4b8');
    setPx(grid, 8, dropY + 1, '#a9f3eb');
  } else if (anim === 'rap') {
    // Fierce focused brows + animated open mic mouth
    setPx(grid, 10, eyeY - 1, OUTLINE_COLOR);
    setPx(grid, 11, eyeY, OUTLINE_COLOR);
    setPx(grid, 14, eyeY, OUTLINE_COLOR);
    setPx(grid, 15, eyeY - 1, OUTLINE_COLOR);
    setPx(grid, 10, eyeY, OUTLINE_COLOR);
    setPx(grid, 14, eyeY + 1, OUTLINE_COLOR);
    setPx(grid, 10, eyeY + 1, OUTLINE_COLOR);
    if (frame % 2 === 0) {
      fillRect(grid, 11, mouthY, 3, 1, '#4d1424');
      setPx(grid, 12, mouthY, accessory === 'grillz' ? '#f2b632' : '#f6ecd8');
    } else {
      fillRect(grid, 11, mouthY, 2, 1, '#4d1424');
    }
  } else {
    // Idle / walk / train eyes + periodic blink
    if (blink) {
      drawHLine(grid, 10, eyeY + 1, 2, OUTLINE_COLOR);
      drawHLine(grid, 14, eyeY + 1, 2, OUTLINE_COLOR);
    } else {
      fillRect(grid, 10, eyeY, 1, 2, OUTLINE_COLOR);
      fillRect(grid, 14, eyeY, 1, 2, OUTLINE_COLOR);
      setPx(grid, 10, eyeY, '#2c2442');
      setPx(grid, 14, eyeY, '#2c2442');
    }
    // Confident smirk
    setPx(grid, 11, mouthY, '#6e3d34');
    setPx(grid, 12, mouthY, '#6e3d34');
    if (accessory === 'grillz' && frame === 1) {
      setPx(grid, 12, mouthY, '#f2b632');
    }
  }
}

function drawHair(
  grid: PixelGrid,
  hair: HairStyle,
  hairRamp: ShadeRamp,
  headY: number,
  cap: CapStyle,
  slim: boolean,
): void {
  const capped = cap !== 'none' && cap !== 'headband';
  const x0 = slim ? 8 : 7;
  const w = slim ? 8 : 10;

  if (hair === 'bald') return;

  if (capped) {
    // Sideburns / temple peek under cap
    setPx(grid, x0, headY + 3, hairRamp.shadow);
    setPx(grid, x0 + w - 1, headY + 3, hairRamp.base);
    if (hair === 'curly_top') {
      setPx(grid, x0 + 1, headY + 2, hairRamp.base);
      setPx(grid, x0 + w - 2, headY + 2, hairRamp.highlight);
    }
    return;
  }

  switch (hair) {
    case 'buzz': {
      fillRect(grid, x0 + 1, headY, w - 2, 2, hairRamp.shadow);
      drawHLine(grid, x0 + 2, headY, w - 4, hairRamp.base);
      break;
    }
    case 'fade': {
      fillRect(grid, x0 + 1, headY - 1, w - 2, 2, hairRamp.base);
      drawHLine(grid, x0 + 2, headY - 1, w - 4, hairRamp.highlight);
      fillRect(grid, x0, headY + 1, w, 1, hairRamp.shadow);
      setPx(grid, x0, headY + 2, hairRamp.shadow);
      break;
    }
    case 'mohawk': {
      fillRect(grid, 10, headY - 3, 4, 4, hairRamp.base);
      drawVLine(grid, 11, headY - 3, 3, hairRamp.highlight);
      drawVLine(grid, 13, headY - 2, 3, hairRamp.shadow);
      break;
    }
    case 'cornrows': {
      fillRect(grid, x0 + 1, headY - 1, w - 2, 2, hairRamp.shadow);
      for (let rx = x0 + 1; rx < x0 + w - 1; rx += 2) {
        drawVLine(grid, rx, headY - 1, 3, hairRamp.highlight);
      }
      break;
    }
    case 'dreads': {
      fillRect(grid, x0 + 1, headY - 1, w - 2, 2, hairRamp.base);
      drawVLine(grid, x0, headY, 5, hairRamp.shadow);
      drawVLine(grid, x0 + w - 1, headY + 1, 4, hairRamp.base);
      break;
    }
    case 'curly_top': {
      fillRect(grid, x0, headY - 2, w, 3, hairRamp.base);
      fillRect(grid, x0 + 1, headY - 2, w - 2, 1, hairRamp.highlight);
      setPx(grid, x0 + 2, headY - 1, hairRamp.shadow);
      setPx(grid, x0 + w - 3, headY - 1, hairRamp.highlight);
      setPx(grid, x0 - 1, headY, hairRamp.shadow);
      setPx(grid, x0 + w, headY, hairRamp.base);
      break;
    }
    case 'long_tied': {
      fillRect(grid, x0 + 1, headY - 1, w - 2, 2, hairRamp.base);
      drawHLine(grid, x0 + 2, headY - 1, w - 4, hairRamp.highlight);
      setPx(grid, x0, headY + 1, hairRamp.shadow);
      setPx(grid, x0 + w - 1, headY + 1, hairRamp.base);
      break;
    }
    case 'mullet': {
      fillRect(grid, x0 + 1, headY - 1, w - 2, 2, hairRamp.base);
      drawHLine(grid, x0 + 3, headY, w - 5, hairRamp.highlight);
      setPx(grid, x0, headY + 1, hairRamp.shadow);
      break;
    }
    case 'side_part': {
      fillRect(grid, x0 + 1, headY - 1, w - 2, 2, hairRamp.base);
      drawHLine(grid, x0 + 3, headY - 1, w - 4, hairRamp.highlight);
      setPx(grid, x0 + 2, headY, hairRamp.shadow);
      setPx(grid, x0, headY + 1, hairRamp.shadow);
      setPx(grid, x0 + w - 1, headY + 1, hairRamp.base);
      break;
    }
  }
}

function drawCap(
  grid: PixelGrid,
  cap: CapStyle,
  capRamp: ShadeRamp,
  palette: PaletteRamp,
  headY: number,
  slim: boolean,
): void {
  if (cap === 'none') return;
  const x0 = slim ? 8 : 7;
  const w = slim ? 8 : 10;

  switch (cap) {
    case 'snapback': {
      fillRect(grid, x0 + 1, headY - 2, w - 2, 3, capRamp.base);
      drawHLine(grid, x0 + 2, headY - 2, w - 4, capRamp.highlight);
      setPx(grid, x0 + Math.floor(w / 2), headY - 2, palette.secondary);
      // Flat forward brim + gold sticker dot
      drawHLine(grid, x0 + 2, headY + 1, w + 1, capRamp.shadow);
      setPx(grid, x0 + w + 1, headY + 1, palette.secondary);
      break;
    }
    case 'fitted': {
      fillRect(grid, x0 + 1, headY - 2, w - 2, 3, capRamp.base);
      drawHLine(grid, x0 + 2, headY - 2, w - 4, capRamp.highlight);
      setPx(grid, x0 + 4, headY, palette.trim);
      // Curved brim
      drawHLine(grid, x0 + 3, headY + 1, w - 1, capRamp.shadow);
      setPx(grid, x0 + w + 1, headY + 2, capRamp.shadow);
      break;
    }
    case 'backwards_cap': {
      fillRect(grid, x0 + 1, headY - 2, w - 2, 3, capRamp.base);
      drawHLine(grid, x0 + 2, headY - 2, w - 4, capRamp.highlight);
      // Plastic snapback strap hole + backwards brim sticking left!
      drawHLine(grid, x0 + 3, headY, 3, palette.secondary);
      drawHLine(grid, x0 - 3, headY + 1, 5, capRamp.shadow);
      break;
    }
    case 'bucket': {
      fillRect(grid, x0 + 1, headY - 2, w - 2, 3, capRamp.base);
      drawHLine(grid, x0 + 1, headY, w - 2, palette.secondary);
      drawHLine(grid, x0 - 1, headY + 1, w + 2, capRamp.shadow);
      setPx(grid, x0 - 1, headY + 2, capRamp.shadow);
      setPx(grid, x0 + w, headY + 2, capRamp.base);
      break;
    }
    case 'beanie': {
      fillRect(grid, x0 + 2, headY - 3, w - 4, 2, capRamp.base);
      fillRect(grid, x0 + 1, headY - 1, w - 2, 2, capRamp.shadow);
      drawHLine(grid, x0 + 1, headY, w - 2, capRamp.highlight);
      setPx(grid, x0 + 3, headY - 3, capRamp.highlight);
      break;
    }
    case 'durag': {
      fillRect(grid, x0 + 1, headY - 1, w - 2, 3, capRamp.base);
      drawHLine(grid, x0 + 2, headY - 1, w - 4, capRamp.highlight);
      // Trailing durag cape at back
      fillRect(grid, x0 - 2, headY + 2, 2, 5, capRamp.shadow);
      setPx(grid, x0 - 1, headY + 4, capRamp.base);
      break;
    }
    case 'headband': {
      drawHLine(grid, x0, headY + 2, w, capRamp.base);
      setPx(grid, x0 + 2, headY + 2, palette.secondary);
      setPx(grid, x0 - 1, headY + 2, capRamp.shadow);
      break;
    }
  }
}

function drawShades(grid: PixelGrid, shades: ShadesStyle, headY: number): void {
  if (shades === 'none') return;
  const y = headY + 4;
  switch (shades) {
    case 'aviator': {
      fillRect(grid, 9, y, 3, 2, '#14101f');
      fillRect(grid, 13, y, 3, 2, '#14101f');
      setPx(grid, 12, y, '#f2b632'); // gold bridge
      setPx(grid, 10, y, '#5c5570');
      setPx(grid, 14, y, '#5c5570');
      break;
    }
    case 'square': {
      fillRect(grid, 9, y, 3, 2, '#14101f');
      fillRect(grid, 13, y, 3, 2, '#14101f');
      drawHLine(grid, 9, y, 7, '#2c2442');
      setPx(grid, 10, y, '#f6ecd8');
      setPx(grid, 14, y, '#f6ecd8');
      break;
    }
    case 'round': {
      fillRect(grid, 9, y, 2, 2, '#1f1930');
      fillRect(grid, 13, y, 2, 2, '#1f1930');
      setPx(grid, 12, y, '#b9831a');
      setPx(grid, 9, y, '#3cc4b8');
      setPx(grid, 13, y, '#3cc4b8');
      break;
    }
    case 'sport_visor': {
      drawHLine(grid, 9, y, 7, '#3cc4b8');
      drawHLine(grid, 9, y + 1, 7, '#14101f');
      setPx(grid, 11, y, '#f6ecd8');
      setPx(grid, 14, y, '#f2b632');
      break;
    }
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
 * Deterministically compose a 24x32 Kairosoft-meets-FlipTop pixel sprite grid
 * across 7 Z-ordered layers with a 1px `#14101f` dark pixel outline.
 */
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

  const grid = createGrid(MC_GRID_W, MC_GRID_H);
  const rng = createRng(appearance.seed);
  const freckle = rng.chance(0.28);

  const metrics = BODY_METRICS[appearance.body] ?? BODY_METRICS.regular;
  const skinRamp = SKIN_RAMPS[appearance.skin] ?? SKIN_RAMPS.kayumanggi;
  const palette = PALETTE_RAMPS[appearance.palette] ?? PALETTE_RAMPS.barangay_night;
  const topRamp = deriveShadeRamp(appearance.topColor || palette.primary);
  const hairRamp = deriveShadeRamp(appearance.hairColor || '#1a1410');
  const capRamp = deriveShadeRamp(appearance.capColor || palette.secondary);
  const pantsColor = blendHex(palette.primary, '#1f1930', 0.65);
  const pantsShadow = blendHex(pantsColor, '#14101f', 0.35);
  const shoeTop = rng.chance(0.5) ? palette.primary : '#2c2442';

  let bounceY = 0;
  if (anim === 'idle' && (safeFrame === 1 || safeFrame === 2)) {
    bounceY = 1;
  } else if (anim === 'rap' && (safeFrame === 1 || safeFrame === 3)) {
    bounceY = -1;
  } else if (anim === 'hype' && (safeFrame === 1 || safeFrame === 2)) {
    bounceY = -2;
  } else if (anim === 'train' && safeFrame === 1) {
    bounceY = 1;
  }

  const headY = 6 + metrics.headOffsetY + bounceY;
  const slimHead = appearance.body === 'slim';

  // Layer 2: Back hair & Legs/Shoes
  drawBackHair(grid, appearance.hair, hairRamp, headY, appearance.cap);
  drawLegsAndShoes(
    grid,
    metrics,
    anim,
    safeFrame,
    palette,
    pantsColor,
    pantsShadow,
    shoeTop,
    bounceY,
  );

  // Layer 3 & 4: Top/Torso & Head Skin
  drawTop(grid, appearance.top, topRamp, palette, skinRamp, metrics, bounceY, appearance.accessory);
  drawHeadBase(grid, headY, skinRamp, slimHead, freckle);

  // Layer 5: Face & Expression
  drawFace(grid, headY, anim, safeFrame, appearance.accessory);

  // Layer 6: Hair, Cap, Shades, Accessories
  drawHair(grid, appearance.hair, hairRamp, headY, appearance.cap, slimHead);
  drawCap(grid, appearance.cap, capRamp, palette, headY, slimHead);
  drawShades(grid, appearance.shades, headY);
  drawAccessories(grid, appearance.accessory, headY, metrics, bounceY, palette);

  // Layer 7: Front Arm & Mic
  drawFrontArmAndMic(grid, appearance, skinRamp, topRamp, metrics, anim, safeFrame, bounceY, station);

  // 1px dark outline around character silhouette
  const outlined = applyOutline(grid, OUTLINE_COLOR);

  // Layer 1 (painted behind feet where transparent): subtle shadow ring
  const shadowY = metrics.torsoBottom + metrics.legHeight + 3;
  for (let sx = 7; sx <= 16; sx++) {
    if (getPx(outlined, sx, shadowY) === null) {
      setPx(outlined, sx, shadowY, 'rgba(12, 8, 20, 0.45)');
    }
  }
  for (let sx = 9; sx <= 14; sx++) {
    if (getPx(outlined, sx, shadowY + 1) === null) {
      setPx(outlined, sx, shadowY + 1, 'rgba(12, 8, 20, 0.3)');
    }
  }

  if (gridCache.size >= MAX_GRID_CACHE) {
    const oldest = gridCache.keys().next().value;
    if (oldest !== undefined) gridCache.delete(oldest);
  }
  gridCache.set(key, outlined);
  return outlined;
}

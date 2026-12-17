import {
  PALETTE_RAMPS,
  SKIN_RAMPS,
  blendHex,
  type PaletteRamp,
  type ShadeRamp,
} from '@/assets/palettes';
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
import type { IsoDir, McAnimState } from '@/types/media';
import {
  applyOutline,
  createGrid,
  drawHLine,
  drawVLine,
  fillRect,
  flipGridX,
  setPx,
  type PixelGrid,
} from './pixelGrid';

export const MC_GRID_W = 32;
export const MC_GRID_H = 40;
export const MC_OUTLINE_COLOR = '#2a1d15';

const INK = MC_OUTLINE_COLOR;
const CREAM = '#fffdf5';
const SOLE_LIGHT = '#fff9ec';
const SOLE_SHADE = '#ddd0b8';
const GOLD = '#ffbe2e';
const GOLD_HI = '#fff6c2';
const GOLD_SH = '#b87614';
const TEAL = '#148f82';
const TEAL_HI = '#5de0d0';
const CRIMSON = '#e64545';
const CRIMSON_HI = '#ff988a';
const CRIMSON_SH = '#9e2020';
const SWEAT = '#40c8eb';
const SWEAT_HI = '#d6f9ff';
const TONGUE = '#e87872';
const MOUTH_DARK = '#7c2429';
const TATTOO_DARK = '#2f3447';
const TATTOO_MID = '#485068';

const gridCache = new Map<string, PixelGrid>();
const MAX_GRID_CACHE = 1000;

interface BodyMetrics {
  headX: number;
  headY: number;
  torsoX: number;
  torsoW: number;
  torsoY: number;
  torsoH: number;
  leftLegX: number;
  rightLegX: number;
  legW: number;
  legY: number;
  legH: number;
}

const BODY_METRICS: Record<BodyType, BodyMetrics> = {
  slim: {
    headX: 8, headY: 9,
    torsoX: 12, torsoW: 8, torsoY: 23, torsoH: 9,
    leftLegX: 13, rightLegX: 17, legW: 2, legY: 32, legH: 4,
  },
  regular: {
    headX: 8, headY: 9,
    torsoX: 11, torsoW: 10, torsoY: 23, torsoH: 9,
    leftLegX: 12, rightLegX: 17, legW: 3, legY: 32, legH: 4,
  },
  stocky: {
    headX: 8, headY: 9,
    torsoX: 10, torsoW: 12, torsoY: 23, torsoH: 9,
    leftLegX: 11, rightLegX: 17, legW: 4, legY: 32, legH: 4,
  },
  tall: {
    headX: 8, headY: 8,
    torsoX: 11, torsoW: 10, torsoY: 22, torsoH: 9,
    leftLegX: 12, rightLegX: 17, legW: 3, legY: 31, legH: 5,
  },
};

interface SkinPalette extends ShadeRamp {
  blush: string;
  mouthLine: string;
  deep: string;
}

const MIC_COLORS: Record<MicStyle, { head: string; hi: string; rim: string; body: string; accent: string }> = {
  classic:  { head: '#c4c0cc', hi: '#fffdf5', rim: '#7b7586', body: '#3f3847', accent: '#6d6678' },
  gold:     { head: '#ffbe2e', hi: '#fff8c9', rim: '#c48014', body: '#b87614', accent: '#ffe17a' },
  wireless: { head: '#504a5e', hi: '#8d869e', rim: '#2a1d15', body: '#353040', accent: '#36d6c4' },
  vintage:  { head: '#e4dfd6', hi: '#ffffff', rim: '#8f8896', body: '#6e6778', accent: '#e64545' },
  taped:    { head: '#9f9aa8', hi: '#ebe6de', rim: '#5e5868', body: '#3e3845', accent: '#f7efe0' },
};

/** 16x14 rounded Kairosoft chibi head spans [leftInclusive, rightInclusive] per row. */
const HEAD_SPANS_FRONT: ReadonlyArray<readonly [number, number]> = [
  [4, 11],
  [2, 13],
  [1, 14],
  [1, 14],
  [0, 15],
  [0, 15],
  [0, 15],
  [0, 15],
  [0, 15],
  [0, 15],
  [1, 14],
  [2, 13],
  [4, 12],
  [6, 11],
];

const HEAD_SPANS_BACK: ReadonlyArray<readonly [number, number]> = [
  [4, 11],
  [2, 13],
  [1, 14],
  [1, 14],
  [0, 15],
  [0, 15],
  [0, 15],
  [0, 15],
  [0, 15],
  [0, 15],
  [1, 14],
  [2, 13],
  [3, 12],
  [5, 10],
];

function parseRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? `${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`
      : clean.padEnd(6, '0').slice(0, 6);
  const n = Number.parseInt(full, 16);
  if (Number.isNaN(n)) return [0x4a, 0x42, 0x52];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * Derive a warm Kairosoft 3-tone ramp. Ultra-dark bases are gently lifted so
 * hair, hoodies, and caps stay distinct inside the 1px `#2a1d15` outline.
 */
function makeWarmRamp(rawHex: string, liftDark = true, hiStrength = 0.28, shStrength = 0.34): ShadeRamp {
  let base = rawHex;
  if (liftDark) {
    const [r, g, b] = parseRgb(rawHex);
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    if (lum < 64) {
      const target = b > r + 4 ? '#4d465e' : '#524036';
      const t = ((64 - lum) / 64) * 0.58;
      base = blendHex(rawHex, target, t);
    }
  }
  return {
    base,
    shadow: blendHex(base, INK, shStrength),
    highlight: blendHex(base, '#fff3d6', hiStrength),
  };
}

function makeSkinPalette(tone: Appearance['skin']): SkinPalette {
  const ramp = SKIN_RAMPS[tone];
  return {
    base: ramp.base,
    highlight: blendHex(ramp.highlight, '#fff4dc', 0.22),
    shadow: blendHex(ramp.shadow, '#522218', 0.18),
    deep: blendHex(ramp.shadow, INK, 0.42),
    blush: blendHex(ramp.base, '#ec5e54', 0.36),
    mouthLine: blendHex(ramp.shadow, '#4a181c', 0.56),
  };
}

/** Compute number of frames in an animation cycle. */
export function getMcFrameCount(_anim: McAnimState): number {
  return 4;
}

/** Deterministic serialized cache key for an MC frame. */
export function getMcFrameKey(
  appearance: Appearance,
  anim: McAnimState,
  frame: number,
  station?: StationType,
  dir: IsoDir = 'se',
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
    dir,
    frame,
  ].join('|');
}

function hasFullCap(cap: CapStyle): boolean {
  return cap !== 'none' && cap !== 'headband';
}

interface PoseOffsets {
  /** Vertical offset for whole body including feet (e.g. hype hop). */
  airY: number;
  /** Vertical bob of torso relative to grounded feet (0 or +1). */
  torsoY: number;
  /** Vertical bob of head relative to torso. */
  headY: number;
  /** Horizontal lean of torso/head toward facing direction (`+` = right). */
  leanX: number;
  /** Extra 1px head lean (e.g. rap forward thrust). */
  headLeanX: number;
  /** Leg swing offsets (left = back/near, right = front/far). */
  lLegDx: number;
  lLegDy: number;
  rLegDx: number;
  rLegDy: number;
}

function computePose(anim: McAnimState, frame: number, station?: StationType): PoseOffsets {
  const p: PoseOffsets = {
    airY: 0,
    torsoY: 0,
    headY: 0,
    leanX: 0,
    headLeanX: 0,
    lLegDx: 0,
    lLegDy: 0,
    rLegDx: 0,
    rLegDy: 0,
  };

  switch (anim) {
    case 'idle':
      p.headY = frame === 2 ? 1 : 0;
      break;
    case 'walk':
      if (frame === 1) {
        p.torsoY = -1;
        p.headY = -1;
        p.lLegDx = -1;
        p.rLegDx = 1;
        p.rLegDy = -1;
      } else if (frame === 3) {
        p.torsoY = -1;
        p.headY = -1;
        p.lLegDx = 1;
        p.lLegDy = -1;
        p.rLegDx = -1;
      }
      break;
    case 'train':
      if (station === 'heavy_bag') {
        p.leanX = frame % 2 === 1 ? 1 : 0;
        p.headY = frame === 2 ? 1 : 0;
        if (frame === 1) p.rLegDx = 1;
      } else if (station === 'beat_station') {
        p.headY = frame % 2 === 1 ? 1 : 0;
        p.torsoY = frame === 3 ? 1 : 0;
      } else if (station === 'writing_desk') {
        p.leanX = 1;
        p.headY = frame === 1 || frame === 3 ? 1 : 0;
      } else if (station === 'vocal_booth' || station === 'cypher_corner') {
        p.leanX = frame === 1 ? 1 : 0;
        p.headY = frame === 2 ? 1 : 0;
      } else {
        // video_lab or unspecified
        p.headY = frame === 2 ? 1 : 0;
      }
      break;
    case 'rap':
      p.leanX = frame === 1 || frame === 3 ? 1 : 0;
      p.headLeanX = 1;
      p.torsoY = frame === 2 ? 1 : 0;
      p.headY = frame === 1 ? -1 : frame === 2 ? 1 : 0;
      if (frame === 1) p.rLegDx = 1;
      break;
    case 'choke':
      p.torsoY = 1;
      p.headY = frame === 1 || frame === 2 ? 2 : 1;
      break;
    case 'hype':
      p.airY = [0, -2, -2, -1][frame] ?? 0;
      if (frame === 1 || frame === 2) {
        p.lLegDx = -1;
        p.rLegDx = 1;
      }
      break;
  }
  return p;
}

function drawLegsAndShoes(
  grid: PixelGrid,
  m: BodyMetrics,
  pose: PoseOffsets,
  pants: ShadeRamp,
  shoe: ShadeRamp,
  palette: PaletteRamp,
): void {
  const baseLegY = m.legY + pose.airY;
  const hipLeft = m.torsoX + 1;
  const hipW = m.torsoW - 2;

  // Pelvis / waistband (bridges torso bounce seamlessly to legs)
  const waistY = baseLegY + Math.min(0, pose.torsoY);
  const waistH = pose.torsoY < 0 ? 2 : 1;
  fillRect(grid, hipLeft, waistY, hipW, waistH, pants.shadow);
  if (hipW > 2) {
    drawHLine(grid, hipLeft + 1, waistY, hipW - 2, pants.base);
  }

  const drawSingleLeg = (lx: number, dx: number, dy: number, isFront: boolean) => {
    const x = lx + dx;
    const y = baseLegY + dy;
    const h = m.legH;
    // Pant leg
    fillRect(grid, x, y, m.legW, h, pants.base);
    drawVLine(grid, x, y, h, pants.shadow);
    if (m.legW >= 3 && isFront) {
      drawVLine(grid, x + 1, y + 1, Math.max(1, h - 1), pants.highlight);
    } else if (m.legW >= 2 && isFront) {
      drawVLine(grid, x + m.legW - 1, y, h, pants.base);
    }
    // Slight crease at cuff
    drawHLine(grid, x, y + h - 1, m.legW, pants.shadow);

    // Chunky 2px Kairosoft sneaker (toe pointing +x)
    const shoeY = y + h;
    const shoeW = m.legW + 1;
    drawHLine(grid, x, shoeY, shoeW, shoe.base);
    setPx(grid, x, shoeY, shoe.shadow);
    setPx(grid, x + 1, shoeY, isFront ? shoe.highlight : shoe.base);
    setPx(grid, x + shoeW - 1, shoeY, isFront ? palette.trim : shoe.shadow);
    // Crisp cream rubber sole resting at y = 37 when grounded
    drawHLine(grid, x, shoeY + 1, shoeW, SOLE_LIGHT);
    setPx(grid, x, shoeY + 1, SOLE_SHADE);
  };

  drawSingleLeg(m.leftLegX, pose.lLegDx, pose.lLegDy, false);
  drawSingleLeg(m.rightLegX, pose.rLegDx, pose.rLegDy, true);
}

function drawTorso(
  grid: PixelGrid,
  appearance: Appearance,
  top: ShadeRamp,
  palette: PaletteRamp,
  skin: SkinPalette,
  m: BodyMetrics,
  pose: PoseOffsets,
  isBack: boolean,
): void {
  const x = m.torsoX + pose.leanX;
  const y = m.torsoY + pose.airY + pose.torsoY;
  const w = m.torsoW;
  const h = m.torsoH;
  const midR = x + Math.floor(w / 2) + 1; // shifted +1px right for 3/4 front
  const midB = x + Math.floor(w / 2) - 1; // shifted -1px left for 3/4 back

  // Rounded-shoulder chibi torso (softer than a flat box)
  drawHLine(grid, x + 1, y, w - 2, top.highlight);
  fillRect(grid, x, y + 1, w, h - 2, top.base);
  drawHLine(grid, x, y + h - 1, w, top.shadow);

  // Soft 3/4 cylindrical shading (lit slightly top-left, warm shadow on far-left curve & right underside)
  drawVLine(grid, x, y + 1, h - 2, top.shadow);
  drawVLine(grid, x + w - 1, y + 2, h - 3, isBack ? top.base : top.shadow);
  if (w >= 8) {
    drawVLine(grid, x + 1, y + 1, h - 3, top.highlight);
  }

  // Slight neck bridge tucked under chin
  fillRect(grid, x + Math.floor(w / 2) - 2, y - 1, 4, 2, skin.shadow);
  fillRect(grid, x + Math.floor(w / 2) - 1, y - 1, 2, 1, isBack ? skin.shadow : skin.base);

  const style: TopStyle = appearance.top;
  switch (style) {
    case 'hoodie': {
      // Ribbed bottom waistband
      drawHLine(grid, x + 1, y + h - 1, w - 2, top.shadow);
      drawHLine(grid, x + 1, y + h - 2, w - 2, blendHex(top.base, INK, 0.2));
      if (isBack) {
        // Draped hood on upper back (with crisp highlight ridge so dark hoodies separate from dark hair)
        fillRect(grid, x + 1, y, w - 2, 4, top.shadow);
        drawHLine(grid, x + 2, y + 1, w - 4, top.highlight);
        fillRect(grid, x + 2, y + 2, w - 4, 2, top.base);
        drawHLine(grid, x + 2, y + 4, w - 4, INK);
      } else {
        // Cozy hood cowl around collar + crisp twin drawstrings
        fillRect(grid, x + 1, y, w - 2, 2, top.shadow);
        drawHLine(grid, x + 2, y, w - 4, top.highlight);
        const stringCol = palette.secondary === top.base ? CREAM : palette.secondary;
        drawVLine(grid, midR - 2, y + 1, 3, stringCol);
        drawVLine(grid, midR + 1, y + 1, 3, stringCol);
        // Kangaroo front pocket
        const pw = Math.max(4, w - 4);
        const px = Math.min(x + w - pw - 1, midR - Math.floor(pw / 2));
        drawHLine(grid, px + 1, y + h - 4, pw - 2, top.shadow);
        fillRect(grid, px, y + h - 3, pw, 2, blendHex(top.base, INK, 0.14));
      }
      break;
    }
    case 'oversized_tee': {
      // Relaxed slightly longer boxy hem (+1px)
      drawHLine(grid, x, y + h, w, top.shadow);
      drawHLine(grid, x + 1, y + h - 1, w - 2, top.base);
      // Crew neck collar rim
      const collarCol = top.highlight;
      drawHLine(grid, x + Math.floor(w / 2) - 2, y, 4, collarCol);
      if (isBack) {
        // Small crisp back streetwear tag/graphic
        fillRect(grid, midB - 1, y + 2, 3, 2, palette.secondary);
      } else {
        // Skin crew-neck dip + crisp mini graphic emblem
        drawHLine(grid, midR - 1, y, 2, skin.base);
        const gx = Math.min(x + w - 4, midR - 2);
        fillRect(grid, gx, y + 2, 4, 3, palette.primary === appearance.topColor ? palette.secondary : palette.primary);
        drawHLine(grid, gx + 1, y + 3, 2, CREAM);
        setPx(grid, gx + 1, y + 2, palette.secondary);
      }
      break;
    }
    case 'basketball_jersey': {
      // Bare rounded shoulders + sporty armhole & side trim
      setPx(grid, x, y + 1, skin.shadow);
      setPx(grid, x + w - 1, y + 1, skin.base);
      drawVLine(grid, x, y + 2, h - 2, palette.secondary);
      drawVLine(grid, x + w - 1, y + 2, h - 2, palette.secondary);
      drawHLine(grid, x + 1, y + h - 1, w - 2, palette.trim);
      const numCol = CREAM;
      if (isBack) {
        drawHLine(grid, x + 2, y, w - 4, palette.trim);
        // Back number block ("08" / "23" feel)
        drawVLine(grid, midB - 1, y + 2, 4, numCol);
        drawVLine(grid, midB + 1, y + 2, 4, numCol);
        setPx(grid, midB, y + 2, numCol);
        setPx(grid, midB, y + 5, numCol);
        setPx(grid, midB, y + 3, numCol);
      } else {
        // V-neck collar showing warm skin + trim
        fillRect(grid, midR - 2, y, 4, 1, skin.base);
        fillRect(grid, midR - 1, y + 1, 2, 1, skin.shadow);
        setPx(grid, midR - 3, y, palette.trim);
        setPx(grid, midR + 2, y, palette.trim);
        setPx(grid, midR - 2, y + 1, palette.trim);
        setPx(grid, midR + 1, y + 1, palette.trim);
        drawHLine(grid, midR - 1, y + 2, 2, palette.trim);
        // Chest stripe + crisp jersey number
        drawHLine(grid, x + 1, y + 4, w - 2, palette.trim);
        fillRect(grid, midR - 1, y + 4, 2, 3, numCol);
        setPx(grid, midR, y + 5, top.base);
      }
      break;
    }
    case 'sando': {
      // Classic Pinoy sleeveless tank with deep scoop & bare shoulders
      fillRect(grid, x, y + 1, 1, 2, skin.shadow);
      fillRect(grid, x + w - 1, y + 1, 1, 2, skin.base);
      const neckTrim = palette.trim === '#14101f' ? top.shadow : palette.trim;
      if (isBack) {
        fillRect(grid, x + Math.floor(w / 2) - 2, y, 4, 2, skin.shadow);
        drawHLine(grid, x + Math.floor(w / 2) - 2, y + 2, 4, top.shadow);
      } else {
        // Scooped bare chest neckline
        fillRect(grid, midR - 2, y, 4, 2, skin.base);
        drawHLine(grid, midR - 1, y + 2, 2, skin.shadow);
        drawHLine(grid, midR - 2, y + 2, 1, neckTrim);
        drawHLine(grid, midR + 1, y + 2, 1, neckTrim);
        drawHLine(grid, midR - 1, y + 3, 2, neckTrim);
      }
      // Subtle vertical ribbed knit lines
      for (let px = x + 2; px < x + w - 1; px += 2) {
        drawVLine(grid, px, y + 4, h - 5, blendHex(top.base, INK, 0.08));
      }
      break;
    }
    case 'bomber': {
      // Puffy flight jacket with contrast striped ribbed collar & waist hem
      const rib = makeWarmRamp(palette.secondary, false);
      drawHLine(grid, x + 1, y, w - 2, rib.base);
      drawHLine(grid, x, y + h - 1, w, rib.shadow);
      drawHLine(grid, x + 1, y + h - 2, w - 2, rib.base);
      if (!isBack) {
        // Inner dark tee peek + bright metallic zip line shifted right
        const zx = Math.min(x + w - 2, midR);
        setPx(grid, zx, y, skin.base);
        drawVLine(grid, zx, y + 1, h - 2, '#f2e8cf');
        drawVLine(grid, zx - 1, y + 1, h - 2, top.shadow);
        // Glossy slanted pocket accents
        setPx(grid, x + 2, y + h - 4, top.shadow);
        setPx(grid, x + 3, y + h - 3, top.shadow);
        if (zx + 2 < x + w) setPx(grid, zx + 2, y + h - 4, top.shadow);
      } else {
        // Subtle quilted back sheen band
        drawHLine(grid, x + 2, y + 2, w - 4, top.highlight);
      }
      break;
    }
    case 'windbreaker': {
      // Retro 90s color-block jacket with bold chest chevron stripe
      const bandA = palette.primary === appearance.topColor ? palette.trim : palette.primary;
      const bandB = palette.secondary === appearance.topColor ? CREAM : palette.secondary;
      drawHLine(grid, x + 1, y, w - 2, bandA);
      drawHLine(grid, x, y + 2, w, bandA);
      drawHLine(grid, x + 1, y + 3, w - 2, bandA);
      drawHLine(grid, x, y + 4, w, bandB);
      drawHLine(grid, x, y + h - 1, w, top.shadow);
      if (!isBack) {
        const zx = Math.min(x + w - 2, midR);
        drawVLine(grid, zx, y + 1, h - 2, top.shadow);
        setPx(grid, zx, y + 1, CREAM);
      }
      break;
    }
    case 'flannel': {
      // Clean readable plaid weave (2px rhythm so it never becomes noisy)
      const checkCol = palette.secondary === appearance.topColor ? top.highlight : palette.secondary;
      for (let py = 1; py < h - 1; py++) {
        for (let px = 0; px < w; px++) {
          if (py % 2 === 0 && px % 2 === 0) {
            setPx(grid, x + px, y + py, top.shadow);
          } else if (py % 2 === 1 && px % 3 === 1) {
            setPx(grid, x + px, y + py, blendHex(top.base, checkCol, 0.45));
          }
        }
      }
      if (!isBack) {
        // Open front showing crisp warm-cream or charcoal inner tee
        const innerX = Math.min(x + w - 3, midR - 1);
        const teeCol = '#3b3545';
        fillRect(grid, innerX, y + 1, 2, h - 1, teeCol);
        setPx(grid, innerX + 1, y + 2, '#5a5268');
        drawHLine(grid, innerX, y, 2, skin.base);
        // Folded lapel collars
        setPx(grid, innerX - 1, y + 1, top.highlight);
        setPx(grid, innerX + 2, y + 1, top.highlight);
      }
      break;
    }
    case 'barong_hoodie': {
      // Iconic glowing piña-cream modern Filipino barong hoodie with golden calado embroidery
      const pinaBase = '#f7eed8';
      const pinaHi = '#fffdf5';
      const pinaSh = '#dfd0b0';
      drawHLine(grid, x + 1, y, w - 2, pinaHi);
      fillRect(grid, x, y + 1, w, h - 2, pinaBase);
      drawVLine(grid, x, y + 1, h - 2, pinaSh);
      drawHLine(grid, x, y + h - 1, w, top.base);
      if (isBack) {
        // Draped cream hood with gold hem trim
        fillRect(grid, x + 1, y, w - 2, 4, pinaSh);
        fillRect(grid, x + 2, y + 1, w - 4, 2, pinaBase);
        drawHLine(grid, x + 2, y + 4, w - 4, GOLD);
      } else {
        // Subtle cream hood cowl + ornate gold geometric U-shaped pechera embroidery
        drawHLine(grid, x + 1, y, w - 2, pinaSh);
        const cx = Math.min(x + w - 3, midR);
        drawVLine(grid, cx - 2, y + 1, h - 3, GOLD);
        drawVLine(grid, cx + 1, y + 1, h - 3, GOLD);
        drawHLine(grid, cx - 2, y + h - 3, 4, GOLD);
        for (let py = y + 2; py < y + h - 3; py += 2) {
          setPx(grid, cx - 1, py, GOLD_SH);
          setPx(grid, cx, py, GOLD_HI);
        }
        drawVLine(grid, cx - 1, y + 1, 2, top.base);
      }
      break;
    }
  }
}

function drawTorsoAccessories(
  grid: PixelGrid,
  accessory: AccessoryStyle,
  cap: CapStyle,
  palette: PaletteRamp,
  m: BodyMetrics,
  pose: PoseOffsets,
  isBack: boolean,
): void {
  const x = m.torsoX + pose.leanX;
  const y = m.torsoY + pose.airY + pose.torsoY;
  const w = m.torsoW;
  const midR = Math.min(x + w - 3, x + Math.floor(w / 2) + 1);

  switch (accessory) {
    case 'chain': {
      if (isBack) {
        drawHLine(grid, x + Math.floor(w / 2) - 2, y, 4, GOLD_SH);
        return;
      }
      // Chunky Cuban-link gold U-chain + gleaming pendant
      setPx(grid, midR - 2, y, GOLD);
      setPx(grid, midR + 1, y, GOLD);
      setPx(grid, midR - 2, y + 1, GOLD_SH);
      setPx(grid, midR - 1, y + 2, GOLD);
      setPx(grid, midR, y + 2, GOLD_HI);
      setPx(grid, midR + 1, y + 1, GOLD);
      setPx(grid, midR - 1, y + 3, GOLD_SH);
      setPx(grid, midR, y + 3, GOLD);
      break;
    }
    case 'rosary': {
      if (isBack) return;
      // Beaded loop + tiny crisp silver cross
      setPx(grid, midR - 2, y, '#e8e2d8');
      setPx(grid, midR + 1, y, '#e8e2d8');
      setPx(grid, midR - 1, y + 1, '#c4bcb0');
      setPx(grid, midR, y + 1, CREAM);
      drawVLine(grid, midR, y + 2, 3, CREAM);
      drawHLine(grid, midR - 1, y + 3, 3, '#e8e2d8');
      break;
    }
    case 'towel': {
      // Classic Pinoy bimpo draped around neck & shoulders
      const stripe = palette.primary === '#f6ecd8' ? CRIMSON : palette.primary;
      if (isBack) {
        fillRect(grid, x + 1, y, w - 2, 2, CREAM);
        drawHLine(grid, x + 1, y + 2, w - 2, '#d8ceba');
      } else {
        drawHLine(grid, x + 1, y, w - 2, CREAM);
        fillRect(grid, x + 1, y, 2, 5, CREAM);
        drawVLine(grid, x + 1, y + 1, 4, '#d8ceba');
        drawHLine(grid, x + 1, y + 3, 2, stripe);
        fillRect(grid, Math.min(x + w - 2, midR + 1), y, 2, 4, CREAM);
        drawHLine(grid, Math.min(x + w - 2, midR + 1), y + 2, 2, stripe);
      }
      break;
    }
    case 'headphones': {
      // When wearing a wide bucket hat, rest chunky DJ cans around the neck
      if (cap === 'bucket') {
        fillRect(grid, x + 1, y, 2, 3, '#3b3545');
        setPx(grid, x + 1, y + 1, TEAL_HI);
        fillRect(grid, x + w - 3, y, 2, 3, '#3b3545');
        setPx(grid, x + w - 2, y + 1, TEAL_HI);
        drawHLine(grid, x + 3, y, Math.max(0, w - 6), INK);
      }
      break;
    }
    default:
      break;
  }
}

function drawMic(grid: PixelGrid, micStyle: MicStyle, mx: number, my: number, upright: boolean): void {
  const c = MIC_COLORS[micStyle];
  if (upright) {
    // Grille head
    if (micStyle === 'vintage') {
      fillRect(grid, mx - 1, my - 2, 3, 2, c.head);
      setPx(grid, mx, my - 2, c.hi);
      setPx(grid, mx, my - 1, c.rim);
      drawVLine(grid, mx, my, 3, c.body);
      setPx(grid, mx, my + 1, c.accent);
    } else {
      fillRect(grid, mx, my - 2, 2, 2, c.head);
      setPx(grid, mx, my - 2, c.hi);
      setPx(grid, mx + 1, my - 1, c.rim);
      drawVLine(grid, mx, my, 3, c.body);
      setPx(grid, mx, my + 1, c.accent);
      if (micStyle === 'taped') setPx(grid, mx, my + 2, c.accent);
    }
  } else {
    // Held casually tilted slightly down/forward
    drawVLine(grid, mx, my, 2, c.body);
    setPx(grid, mx, my + 1, c.accent);
    fillRect(grid, mx, my - 2, 2, 2, c.head);
    setPx(grid, mx, my - 2, c.hi);
  }
}

function paintForearm(
  grid: PixelGrid,
  x: number,
  y: number,
  w: number,
  h: number,
  skin: SkinPalette,
  tattoo: boolean,
): void {
  fillRect(grid, x, y, w, h, skin.base);
  setPx(grid, x, y, skin.shadow);
  if (tattoo) {
    for (let py = 0; py < h; py++) {
      for (let px = 0; px < w; px++) {
        if ((px + py) % 2 === 0) {
          setPx(grid, x + px, y + py, py % 2 === 0 ? TATTOO_DARK : TATTOO_MID);
        }
      }
    }
  }
}

/** Draw the viewer-left arm (near/off-hand arm in SE, far-back arm in NE). */
function drawLeftArm(
  grid: PixelGrid,
  appearance: Appearance,
  skin: SkinPalette,
  top: ShadeRamp,
  m: BodyMetrics,
  anim: McAnimState,
  frame: number,
  pose: PoseOffsets,
  isBack: boolean,
  station?: StationType,
): void {
  const sx = m.torsoX + pose.leanX - 2;
  const sy = m.torsoY + pose.airY + pose.torsoY + 1;
  const sleeveless = appearance.top === 'sando' || appearance.top === 'basketball_jersey';
  const isBarong = appearance.top === 'barong_hoodie';
  const sleeveBase = isBarong ? '#f7eed8' : top.base;
  const sleeveSh = isBarong ? '#dfd0b0' : top.shadow;
  const sleeveCol = sleeveless ? skin.base : isBack ? sleeveSh : sleeveBase;
  const tattoo = appearance.accessory === 'sleeve_tattoo';

  if (anim === 'hype') {
    // Raised pumping victory arm held clearly out from the cheek!
    const lift = frame === 1 || frame === 2 ? -1 : 0;
    fillRect(grid, sx - 1, sy - 1 + lift, 2, 3, sleeveCol);
    paintForearm(grid, sx - 2, sy - 3 + lift, 2, 2, skin, tattoo && sleeveless);
    setPx(grid, sx - 2, sy - 3 + lift, skin.highlight);
    return;
  }

  if (anim === 'rap') {
    // Expressive gesturing off-hand pumping clearly outward to the beat
    const pump = frame === 1 || frame === 3 ? -1 : 0;
    fillRect(grid, sx - 1, sy + pump, 2, 2, sleeveCol);
    if (tattoo && !sleeveless) paintForearm(grid, sx - 2, sy + pump + 1, 1, 1, skin, true);
    fillRect(grid, sx - 2, sy + pump - 1, 2, 2, skin.base);
    setPx(grid, sx - 2, sy + pump - 1, skin.highlight);
    return;
  }

  if (anim === 'train' && station === 'heavy_bag') {
    // Guard boxing glove tucked near left shoulder
    fillRect(grid, sx, sy, 2, 2, sleeveCol);
    fillRect(grid, sx - 1, sy - 1, 3, 2, CRIMSON);
    setPx(grid, sx, sy - 1, CRIMSON_HI);
    setPx(grid, sx, sy + 1, CREAM);
    return;
  }

  if (anim === 'train' && station === 'beat_station') {
    const tap = frame % 2 === 0 ? 0 : 1;
    fillRect(grid, sx, sy, 2, 3, sleeveCol);
    fillRect(grid, sx + 1, sy + 3 + tap, 2, 2, skin.base);
    return;
  }

  if (anim === 'train' && station === 'cypher_corner') {
    const lift = frame === 2 ? -1 : 0;
    fillRect(grid, sx, sy + lift, 2, 3, sleeveCol);
    fillRect(grid, sx - 1, sy + 2 + lift, 2, 2, skin.base);
    return;
  }

  const swing = anim === 'walk' ? (frame === 1 ? -1 : frame === 3 ? 1 : 0) : anim === 'choke' ? 1 : 0;
  // Upper sleeve
  fillRect(grid, sx, sy + swing, 2, tattoo ? 2 : 3, sleeveCol);
  setPx(grid, sx, sy + swing, sleeveless ? skin.shadow : sleeveSh);
  // Subtle separation from torso so matching arm doesn't flatten into chest
  const seamCol = sleeveless ? skin.shadow : isBarong ? '#c9b796' : sleeveSh;
  drawVLine(grid, sx + 1, sy + 1 + swing, 2, seamCol);
  // Forearm + cute stubby hand
  if (tattoo) {
    paintForearm(grid, sx, sy + 2 + swing, 2, 2, skin, true);
    fillRect(grid, sx, sy + 4 + swing, 2, 2, skin.base);
  } else {
    fillRect(grid, sx, sy + 3 + swing, 2, 2, skin.base);
  }
  setPx(grid, sx, sy + (tattoo ? 5 : 4) + swing, skin.shadow);

  // Rhyme notebook tucked in off-hand when equipped
  if (appearance.accessory === 'notebook') {
    const nbX = sx - 1;
    const nbY = sy + 2 + swing;
    fillRect(grid, nbX, nbY, 3, 4, GOLD);
    drawVLine(grid, nbX, nbY, 4, INK);
    drawVLine(grid, nbX + 1, nbY + 1, 2, CREAM);
    setPx(grid, nbX + 2, nbY + 3, GOLD_SH);
  }
}

/** Draw the viewer-right arm (forward-facing arm holding mic / performing action). */
function drawRightArm(
  grid: PixelGrid,
  appearance: Appearance,
  skin: SkinPalette,
  top: ShadeRamp,
  m: BodyMetrics,
  anim: McAnimState,
  frame: number,
  pose: PoseOffsets,
  isBack: boolean,
  station?: StationType,
): void {
  const sx = m.torsoX + pose.leanX + m.torsoW;
  const sy = m.torsoY + pose.airY + pose.torsoY + 1;
  const sleeveless = appearance.top === 'sando' || appearance.top === 'basketball_jersey';
  const isBarong = appearance.top === 'barong_hoodie';
  const sleeveBase = isBarong ? '#f7eed8' : top.base;
  const sleeveSh = isBarong ? '#dfd0b0' : top.shadow;
  const sleeveCol = sleeveless ? skin.base : sleeveBase;
  const tattoo = appearance.accessory === 'sleeve_tattoo';

  if (anim === 'rap') {
    // Mic held clearly forward near the mouth without burying the cheek
    const lift = frame === 1 || frame === 3 ? -1 : 0;
    fillRect(grid, sx, sy, 2, 2, sleeveCol);
    fillRect(grid, sx + 1, sy - 1 + lift, 2, 2, skin.base);
    setPx(grid, sx + 2, sy - 1 + lift, skin.highlight);
    drawMic(grid, appearance.mic, sx + 2, sy - 2 + lift, true);
    return;
  }

  if (anim === 'hype') {
    // Victory arm + mic thrust high & outward in a joyful open V-pose!
    const lift = frame === 1 || frame === 2 ? -1 : 0;
    fillRect(grid, sx + 1, sy - 1 + lift, 2, 3, sleeveCol);
    setPx(grid, sx, sy + lift, sleeveCol);
    fillRect(grid, sx + 2, sy - 3 + lift, 2, 2, skin.base);
    setPx(grid, sx + 3, sy - 3 + lift, skin.highlight);
    drawMic(grid, appearance.mic, sx + 3, sy - 4 + lift, true);
    return;
  }

  if (anim === 'choke') {
    // Limp drooped arm with mic hanging low
    fillRect(grid, sx, sy + 1, 2, 3, sleeveSh);
    fillRect(grid, sx, sy + 4, 2, 2, skin.base);
    drawMic(grid, appearance.mic, sx + 1, sy + 4, false);
    return;
  }

  if (anim === 'train') {
    if (station === 'heavy_bag') {
      // Snappy jab/cross with bright crimson boxing glove!
      const reach = frame === 1 ? 3 : frame === 3 ? 2 : 1;
      fillRect(grid, sx, sy, reach + 1, 2, sleeveCol);
      if (tattoo) paintForearm(grid, sx + 1, sy, reach, 2, skin, true);
      fillRect(grid, sx + reach, sy - 1, 3, 3, CRIMSON);
      setPx(grid, sx + reach + 1, sy - 1, CRIMSON_HI);
      setPx(grid, sx + reach + 2, sy + 1, CRIMSON_SH);
      drawVLine(grid, sx + reach, sy, 2, CREAM);
      return;
    }
    if (station === 'writing_desk') {
      // Scribbling rhymes forward with golden pen
      const penDx = frame % 2;
      const penDy = frame === 2 ? 1 : 0;
      fillRect(grid, sx, sy, 2, 3, sleeveCol);
      fillRect(grid, sx + 1, sy + 2 + penDy, 2, 2, skin.base);
      drawHLine(grid, sx + 2 + penDx, sy + 3 + penDy, 2, GOLD);
      setPx(grid, sx + 4 + penDx, sy + 3 + penDy, TEAL_HI);
      return;
    }
    if (station === 'beat_station') {
      // Finger-drumming MPC pads
      const tap = frame % 2 === 1 ? 0 : 1;
      fillRect(grid, sx, sy, 2, 3, sleeveCol);
      fillRect(grid, sx + 1, sy + 2 + tap, 2, 2, skin.base);
      return;
    }
    if (station === 'vocal_booth' || station === 'cypher_corner') {
      const lift = frame % 2 === 1 ? -1 : 0;
      fillRect(grid, sx, sy, 2, 2, sleeveCol);
      fillRect(grid, sx + 1, sy - 1 + lift, 2, 2, skin.base);
      drawMic(grid, appearance.mic, sx + 2, sy - 2 + lift, true);
      return;
    }
    // video_lab: framing / presenting with hand raised
    const wave = frame % 2 === 1 ? -1 : 0;
    fillRect(grid, sx, sy, 2, 2, sleeveCol);
    fillRect(grid, sx + 1, sy - 1 + wave, 2, 2, skin.base);
    setPx(grid, sx + 2, sy - 2 + wave, TEAL_HI);
    return;
  }

  // Idle & walk default arm
  const swing = anim === 'walk' ? (frame === 1 ? 1 : frame === 3 ? -1 : 0) : 0;
  fillRect(grid, sx, sy + swing, 2, tattoo ? 2 : 3, sleeveCol);
  setPx(grid, sx, sy + swing, sleeveless ? skin.shadow : sleeveSh);
  if (tattoo) {
    paintForearm(grid, sx, sy + 2 + swing, 2, 2, skin, true);
    fillRect(grid, sx, sy + 4 + swing, 2, 2, skin.base);
  } else {
    fillRect(grid, sx, sy + 3 + swing, 2, 2, skin.base);
  }
  if (anim === 'idle' && !isBack) {
    drawMic(grid, appearance.mic, sx + 1, sy + 3 + swing, false);
  }
}

function drawBackHair(
  grid: PixelGrid,
  hairStyle: HairStyle,
  hair: ShadeRamp,
  cap: CapStyle,
  palette: PaletteRamp,
  hx: number,
  hy: number,
  isBack: boolean,
): void {
  const r = (dx: number, dy: number, w: number, h: number, col: string) =>
    fillRect(grid, hx + dx, hy + dy, w, h, col);
  const fullCap = hasFullCap(cap);

  if (hairStyle === 'long_tied') {
    const tie = palette.trim === '#14101f' ? GOLD : palette.trim;
    if (!isBack) {
      // Lively ponytail/bun peeking out back-left
      const py = fullCap ? 5 : 4;
      r(-2, py + 1, 2, 2, tie);
      r(-4, py + 1, 2, 4, hair.base);
      r(-4, py + 5, 3, 2, hair.shadow);
      setPx(grid, hx - 3, hy + py + 1, hair.highlight);
    }
  } else if (hairStyle === 'mullet' && !isBack) {
    // Feathered flowing back neck tail
    r(-2, 7, 3, 7, hair.shadow);
    r(-1, 8, 2, 5, hair.base);
  } else if (hairStyle === 'dreads' && !isBack) {
    // Chunky locs cascading behind near ear & shoulder
    r(-2, 5, 2, 8, hair.shadow);
    setPx(grid, hx - 2, hy + 7, hair.base);
    setPx(grid, hx - 2, hy + 10, hair.base);
    r(-1, 10, 2, 4, hair.base);
  }
}

function drawHeadFront(
  grid: PixelGrid,
  appearance: Appearance,
  skin: SkinPalette,
  hair: ShadeRamp,
  capRamp: ShadeRamp,
  palette: PaletteRamp,
  anim: McAnimState,
  frame: number,
  hx: number,
  hy: number,
  station?: StationType,
): void {
  const r = (dx: number, dy: number, w: number, h: number, col: string) =>
    fillRect(grid, hx + dx, hy + dy, w, h, col);
  const px = (dx: number, dy: number, col: string) => setPx(grid, hx + dx, hy + dy, col);

  // Hair parts sitting behind head silhouette
  drawBackHair(grid, appearance.hair, hair, appearance.cap, palette, hx, hy, false);

  // Cute rounded 16x14 chibi head fill
  for (let dy = 0; dy < HEAD_SPANS_FRONT.length; dy++) {
    const [l, ri] = HEAD_SPANS_FRONT[dy]!;
    drawHLine(grid, hx + l, hy + dy, ri - l + 1, skin.base);
  }

  // 3-tone hue-shifted skin shading (top-left warm light, warm shadow along jaw & near-back curve)
  r(4, 1, 7, 1, skin.highlight);
  r(2, 2, 8, 2, skin.highlight);
  r(1, 4, 2, 4, skin.shadow);
  r(0, 5, 1, 4, skin.shadow);
  r(2, 11, 2, 1, skin.shadow);
  r(4, 12, 9, 1, skin.shadow);
  r(6, 13, 6, 1, skin.shadow);
  // Crisp soft 1px forehead/cheek highlight kisses
  r(4, 6, 2, 1, skin.highlight);
  px(10, 6, skin.highlight);
  // Crisp 1px chin separator line for clean Kairosoft head-over-body readability
  drawHLine(grid, hx + 6, hy + 13, 6, INK);
  px(5, 12, skin.deep);
  px(12, 12, skin.deep);

  // Cute tiny near ear (viewer-left for 3/4 SE)
  r(-1, 7, 2, 3, skin.base);
  px(0, 8, skin.shadow);
  px(-1, 9, skin.shadow);

  // Rosy warm cheek pixel tints
  r(4, 10, 2, 1, skin.blush);
  r(13, 10, 2, 1, skin.blush);

  // Tiny cute nose hint (shifted right for 3/4 view)
  px(10, 9, skin.shadow);

  // Expressive Kairosoft eyes (near: dx=6..7, far: dx=12..13)
  const blink = anim === 'idle' && frame === 3;
  const fierce =
    anim === 'rap' ||
    (anim === 'train' && (station === 'heavy_bag' || station === 'vocal_booth' || station === 'cypher_corner'));

  if (anim === 'hype') {
    // Joyful happy ^^ arched eyes
    px(5, 9, INK); px(6, 8, INK); px(7, 8, INK); px(8, 9, INK);
    px(11, 9, INK); px(12, 8, INK); px(13, 8, INK); px(14, 9, INK);
  } else if (anim === 'choke') {
    if (frame % 2 === 1) {
      // Squeezed >< panicked eyes
      px(5, 7, INK); px(6, 8, INK); px(7, 8, INK); px(5, 9, INK);
      px(14, 7, INK); px(13, 8, INK); px(12, 8, INK); px(14, 9, INK);
    } else {
      // Wide shocked O_O eyes
      r(5, 7, 3, 3, CREAM);
      px(6, 8, INK);
      r(12, 7, 3, 3, CREAM);
      px(13, 8, INK);
    }
    // Raised worried brows
    drawHLine(grid, hx + 5, hy + 5, 2, hair.shadow);
    px(7, 4, hair.shadow);
    drawHLine(grid, hx + 13, hy + 5, 2, hair.shadow);
    px(12, 4, hair.shadow);
  } else if (blink) {
    // Cute relaxed horizontal blink
    drawHLine(grid, hx + 5, hy + 8, 3, INK);
    drawHLine(grid, hx + 12, hy + 8, 3, INK);
  } else {
    // Crisp 2x3 dark-ink eyes with bright 1x1 white twinkle highlight
    r(6, 7, 2, 3, INK);
    px(6, 7, CREAM);
    r(12, 7, 2, 3, INK);
    px(12, 7, CREAM);
    if (fierce) {
      // Focused angled battle brows
      px(5, 5, INK); px(6, 5, INK); px(7, 6, INK);
      px(11, 6, INK); px(12, 5, INK); px(13, 5, INK);
    } else {
      // Soft friendly mini-brows
      drawHLine(grid, hx + 6, hy + 5, 2, hair.shadow);
      drawHLine(grid, hx + 12, hy + 5, 2, hair.shadow);
    }
  }

  // Expressive mouth (shifted right, centered at dx=9..11, dy=11)
  const grillz = appearance.accessory === 'grillz';
  const teethCol = grillz ? GOLD : CREAM;
  if (anim === 'hype') {
    r(8, 10, 5, 2, MOUTH_DARK);
    drawHLine(grid, hx + 8, hy + 10, 5, teethCol);
    if (grillz) px(10, 10, GOLD_HI);
    px(10, 11, TONGUE);
  } else if (anim === 'rap') {
    if (frame % 2 === 1) {
      r(8, 10, 5, 2, MOUTH_DARK);
      drawHLine(grid, hx + 8, hy + 10, 5, teethCol);
      px(10, 12, MOUTH_DARK);
      px(10, 11, TONGUE);
    } else {
      r(9, 10, 3, 2, MOUTH_DARK);
      drawHLine(grid, hx + 9, hy + 10, 3, teethCol);
    }
  } else if (anim === 'choke') {
    // Tiny anxious 'o' or wobbly squiggle
    if (frame % 2 === 0) {
      r(9, 11, 2, 2, MOUTH_DARK);
    } else {
      px(8, 11, skin.mouthLine);
      px(9, 12, skin.mouthLine);
      px(10, 11, skin.mouthLine);
      px(11, 12, skin.mouthLine);
    }
  } else if (anim === 'train' && (station === 'vocal_booth' || station === 'cypher_corner') && frame % 2 === 1) {
    r(9, 10, 3, 2, MOUTH_DARK);
    drawHLine(grid, hx + 9, hy + 10, 3, teethCol);
  } else if (anim === 'train' && station === 'heavy_bag') {
    drawHLine(grid, hx + 8, hy + 11, 4, teethCol);
    px(10, 11, skin.mouthLine);
  } else {
    // Friendly confident Kairosoft smile / smirk
    if (appearance.seed % 2 === 0) {
      px(8, 11, skin.mouthLine);
      px(9, 11, grillz ? GOLD : skin.mouthLine);
      px(10, 11, skin.mouthLine);
      px(11, 10, skin.mouthLine);
    } else {
      drawHLine(grid, hx + 9, hy + 11, 2, grillz ? GOLD : skin.mouthLine);
      px(11, 10, skin.mouthLine);
    }
  }

  // Hair front layer (clipped gracefully when a full cap is worn)
  drawHairFront(grid, appearance.hair, hair, appearance.cap, skin, hx, hy);

  // Cap / headwear
  if (appearance.cap !== 'none') {
    drawCapFront(grid, appearance.cap, capRamp, palette, hair, hx, hy, frame);
  }

  // Shades (slip 1px down during choke so panicked eyes hilariously peek over the rim!)
  if (appearance.shades !== 'none') {
    drawShades(grid, appearance.shades, palette, hx, anim === 'choke' ? hy + 1 : hy);
  }

  // Head accessories (earring, over-ear headphones)
  if (appearance.accessory === 'earring') {
    px(-1, 10, GOLD);
    px(0, 10, GOLD_HI);
  }
  if (appearance.accessory === 'headphones' && appearance.cap !== 'bucket') {
    // Slim dark headband arcing over crown
    const arcY = hasFullCap(appearance.cap) ? -2 : -1;
    drawHLine(grid, hx + 3, hy + arcY, 10, '#3b3545');
    drawHLine(grid, hx + 5, hy + arcY, 6, '#5c5468');
    r(1, arcY + 1, 2, 2, '#3b3545');
    r(0, arcY + 3, 1, 4, '#3b3545');
    r(13, arcY + 1, 2, 2, '#3b3545');
    // Chunky cushioned teal earcup over near ear
    r(-2, 6, 3, 4, '#3b3545');
    r(-1, 7, 2, 2, TEAL);
    px(-1, 7, TEAL_HI);
  }

  // Animated bright blue-teal sweat drop on temple below cap brim in choke
  if (anim === 'choke') {
    const sy = 6 + (frame % 3);
    px(2, sy - 1, SWEAT);
    px(1, sy, SWEAT);
    px(2, sy, SWEAT_HI);
    px(1, sy + 1, SWEAT);
    px(2, sy + 1, SWEAT);
  }
}

function drawHairFront(
  grid: PixelGrid,
  style: HairStyle,
  hair: ShadeRamp,
  cap: CapStyle,
  skin: SkinPalette,
  hx: number,
  hy: number,
): void {
  const r = (dx: number, dy: number, w: number, h: number, col: string) =>
    fillRect(grid, hx + dx, hy + dy, w, h, col);
  const px = (dx: number, dy: number, col: string) => setPx(grid, hx + dx, hy + dy, col);
  const fullCap = hasFullCap(cap);

  if (style === 'bald') {
    if (!fullCap) {
      // Cute shiny dome gleam
      r(4, 1, 3, 1, CREAM);
      px(3, 2, skin.highlight);
    }
    return;
  }

  // Subtle sideburn / temple peek when wearing a full cap
  if (fullCap) {
    // Soft 1px shadow cast under cap edge (painted first so hair tufts sit on top)
    drawHLine(grid, hx + 2, hy + 4, 12, skin.shadow);
    if (style !== 'buzz') {
      r(0, 4, 2, 3, hair.shadow);
      px(2, 4, hair.base);
      if (style === 'curly_top' || style === 'side_part') {
        r(4, 4, 2, 1, hair.base);
        r(8, 4, 2, 1, hair.base);
        px(12, 4, hair.base);
      }
      if (style === 'dreads') {
        r(0, 5, 2, 5, hair.base);
        r(14, 5, 2, 4, hair.shadow);
      }
    } else {
      r(0, 4, 1, 2, blendHex(skin.shadow, hair.base, 0.55));
    }
    return;
  }

  switch (style) {
    case 'buzz': {
      r(4, 0, 8, 1, hair.highlight);
      r(2, 1, 12, 2, hair.base);
      r(1, 3, 14, 1, hair.shadow);
      r(0, 4, 2, 2, blendHex(skin.base, hair.base, 0.55));
      px(15, 4, hair.shadow);
      break;
    }
    case 'fade': {
      // Crisp voluminous top + soft tapered high fade
      r(4, -1, 8, 1, hair.base);
      r(2, 0, 12, 3, hair.base);
      r(1, 2, 14, 2, hair.base);
      r(4, 0, 5, 1, hair.highlight);
      r(3, 1, 3, 1, hair.highlight);
      // Tapered fade shadow around temples & above ear
      const fadeMid = blendHex(skin.base, hair.base, 0.55);
      r(0, 4, 2, 2, hair.shadow);
      px(0, 6, fadeMid);
      px(1, 6, fadeMid);
      px(2, 4, hair.shadow);
      r(14, 4, 2, 1, hair.shadow);
      drawHLine(grid, hx + 3, hy + 4, 11, skin.shadow);
      break;
    }
    case 'mohawk': {
      // Shaved/faded sides + bold spiky central crest
      const fadeMid = blendHex(skin.base, hair.shadow, 0.45);
      r(0, 4, 2, 2, fadeMid);
      r(5, -1, 6, 4, hair.base);
      r(6, -2, 4, 2, hair.base);
      r(7, -3, 3, 2, hair.highlight);
      px(5, -2, hair.highlight);
      px(10, -2, hair.base);
      r(6, 3, 4, 1, hair.shadow);
      break;
    }
    case 'cornrows': {
      // Sleek close-hugging braided rows with subtle part grooves & soft top sheen
      const softHi = blendHex(hair.base, hair.highlight, 0.55);
      r(4, 0, 8, 1, hair.base);
      r(2, 1, 12, 3, hair.base);
      r(1, 3, 14, 1, hair.base);
      for (const rx of [3, 6, 9, 12]) {
        drawVLine(grid, hx + rx, hy + 1, 3, INK);
        px(rx + 1, 1, softHi);
      }
      drawHLine(grid, hx + 2, hy + 4, 12, skin.shadow);
      r(0, 4, 2, 3, hair.shadow);
      break;
    }
    case 'dreads': {
      // Stylish chunky staggered locs crowning & framing both sides
      const softHi = blendHex(hair.base, hair.highlight, 0.5);
      r(3, -1, 10, 2, hair.base);
      r(1, 1, 14, 3, hair.base);
      for (let i = 1; i <= 13; i += 3) {
        r(i, 0, 2, 4, i % 2 === 0 ? hair.base : hair.shadow);
        px(i, 1, softHi);
        px(i + 1, 4, hair.shadow);
        if (i % 2 === 1) px(i, 5, hair.shadow);
      }
      // Side framing locs
      r(0, 4, 2, 7, hair.base);
      px(0, 6, hair.shadow);
      px(1, 8, hair.shadow);
      r(2, 4, 1, 4, hair.shadow);
      r(14, 4, 2, 6, hair.shadow);
      px(15, 5, hair.base);
      px(15, 8, hair.base);
      break;
    }
    case 'curly_top': {
      // Adorable bouncy cloud of rounded curls (matching barangay-studio!)
      r(3, -2, 10, 2, hair.base);
      r(1, -1, 14, 4, hair.base);
      r(0, 1, 16, 3, hair.base);
      // Bouncy highlight puffs
      r(3, -1, 2, 2, hair.highlight);
      r(7, -2, 2, 2, hair.highlight);
      r(11, -1, 2, 2, hair.highlight);
      r(1, 1, 2, 1, hair.highlight);
      // Scalloped cute bangs
      r(0, 4, 2, 2, hair.shadow);
      r(3, 4, 2, 1, hair.shadow);
      r(7, 4, 2, 1, hair.shadow);
      r(11, 4, 2, 1, hair.shadow);
      r(14, 4, 2, 2, hair.shadow);
      break;
    }
    case 'long_tied': {
      // Smooth rounded parted crown + soft side-framing bangs (ponytail drawn behind)
      r(4, -1, 8, 1, hair.base);
      r(2, 0, 12, 3, hair.base);
      r(1, 2, 14, 2, hair.base);
      r(4, 0, 4, 1, hair.highlight);
      r(10, 1, 2, 1, hair.highlight);
      r(0, 4, 2, 4, hair.shadow);
      px(2, 4, hair.base);
      r(3, 3, 2, 2, hair.base);
      r(14, 4, 2, 3, hair.shadow);
      break;
    }
    case 'mullet': {
      // Choppy fluffy top + feathered back (tail drawn behind)
      r(3, -1, 10, 2, hair.base);
      r(1, 1, 14, 3, hair.base);
      r(4, 0, 3, 1, hair.highlight);
      r(9, 0, 2, 1, hair.highlight);
      r(0, 4, 2, 4, hair.base);
      r(3, 4, 2, 1, hair.shadow);
      r(8, 4, 2, 1, hair.shadow);
      r(13, 4, 2, 1, hair.shadow);
      break;
    }
    case 'side_part': {
      // Neat swooping Tito-style side-parted hair with soft swept bangs
      r(4, -1, 8, 1, hair.base);
      r(2, 0, 12, 3, hair.base);
      r(1, 2, 14, 2, hair.base);
      // Crisp 1px part line at dx=5
      px(5, 0, skin.shadow);
      px(5, 1, hair.shadow);
      // Swooping highlight waves
      r(2, 1, 3, 1, hair.highlight);
      r(6, 0, 5, 1, hair.highlight);
      r(8, 1, 4, 1, hair.highlight);
      // Soft diagonal side-sweep over forehead & clean sideburn
      r(0, 4, 2, 3, hair.shadow);
      r(2, 4, 2, 1, hair.base);
      r(11, 4, 4, 1, hair.base);
      px(14, 5, hair.shadow);
      break;
    }
  }
}

function drawCapFront(
  grid: PixelGrid,
  cap: CapStyle,
  c: ShadeRamp,
  palette: PaletteRamp,
  hair: ShadeRamp,
  hx: number,
  hy: number,
  frame: number,
): void {
  const r = (dx: number, dy: number, w: number, h: number, col: string) =>
    fillRect(grid, hx + dx, hy + dy, w, h, col);
  const px = (dx: number, dy: number, col: string) => setPx(grid, hx + dx, hy + dy, col);
  const accent = palette.secondary === c.base ? CREAM : palette.secondary;

  switch (cap) {
    case 'snapback': {
      // Plump rounded dome + button + front patch + bold flat right-jutting brim
      r(5, -2, 6, 1, c.highlight);
      px(8, -2, accent);
      r(2, -1, 12, 2, c.base);
      r(1, 1, 14, 2, c.base);
      r(3, 0, 4, 1, c.highlight);
      r(1, 2, 2, 1, c.shadow);
      // Front-right emblem badge
      r(10, 0, 3, 2, accent);
      px(11, 1, INK);
      // Hat band & crisp flat brim sticking right with contrast underbrim
      r(0, 3, 16, 1, c.shadow);
      r(9, 3, 11, 1, c.base);
      r(11, 4, 9, 1, c.shadow);
      drawHLine(grid, hx + 12, hy + 4, 6, accent);
      break;
    }
    case 'fitted': {
      // Sleek snug dome + slightly shorter curved brim
      r(5, -2, 6, 1, c.highlight);
      r(2, -1, 12, 2, c.base);
      r(1, 1, 14, 2, c.base);
      r(3, 0, 3, 1, c.highlight);
      r(11, 0, 2, 2, CREAM);
      r(0, 3, 16, 1, c.shadow);
      r(9, 3, 9, 1, c.base);
      r(11, 4, 8, 1, c.shadow);
      px(18, 4, c.base);
      break;
    }
    case 'bucket': {
      // Soft tapered crown + band + wide floppy 360° brim
      r(4, -2, 8, 1, c.highlight);
      r(2, -1, 12, 3, c.base);
      r(3, 0, 4, 1, c.highlight);
      r(1, 2, 14, 1, c.shadow);
      r(0, 3, 16, 1, c.base);
      r(-2, 4, 20, 1, c.base);
      px(-3, 5, c.shadow);
      px(-2, 5, c.shadow);
      px(17, 5, c.shadow);
      px(18, 5, c.shadow);
      break;
    }
    case 'beanie': {
      // Cozy tall ribbed knit dome + chunky folded cuff
      r(5, -3, 6, 1, c.highlight);
      r(3, -2, 10, 2, c.base);
      r(1, 0, 14, 2, c.base);
      // Subtle vertical knit ribs
      for (const rx of [4, 7, 10, 12]) {
        drawVLine(grid, hx + rx, hy - 1, 3, c.shadow);
      }
      // Thick folded ribbed cuff
      r(0, 2, 16, 2, c.shadow);
      r(1, 2, 14, 1, c.base);
      for (const rx of [2, 5, 8, 11, 14]) {
        px(rx, 3, c.base);
      }
      break;
    }
    case 'durag': {
      // Glossy wrapped skullcap + forehead band + stylish flowing back-left cape
      r(4, -1, 8, 1, c.highlight);
      r(2, 0, 12, 3, c.base);
      r(1, 2, 14, 2, c.base);
      r(3, 0, 5, 1, c.highlight);
      drawVLine(grid, hx + 8, hy - 1, 4, c.shadow); // crisp center seam
      r(0, 3, 16, 1, c.shadow);
      // Flowing tail draping behind near ear
      r(-2, 4, 3, 7, c.base);
      r(-3, 6, 1, 5, c.shadow);
      r(-1, 5, 1, 4, c.highlight);
      r(-3, 11, 3, 2, c.shadow);
      break;
    }
    case 'headband': {
      // Vibrant cloth wrap across forehead + fluttering knot tails at back-left
      r(0, 3, 16, 2, c.base);
      r(2, 3, 12, 1, c.highlight);
      px(10, 3, accent);
      px(11, 3, accent);
      const flutter = frame % 2 === 1 ? -1 : 0;
      r(-2, 3, 2, 2, c.shadow);
      px(-3, 3 + flutter, c.base);
      px(-3, 5, c.base);
      break;
    }
    case 'backwards_cap': {
      // Chunky reversed snapback: front cutout arch + bold flat brim sticking back-left!
      r(5, -2, 6, 1, c.highlight);
      px(7, -2, accent);
      r(2, -1, 12, 2, c.base);
      r(1, 1, 14, 2, c.base);
      r(4, 0, 4, 1, c.highlight);
      r(0, 3, 16, 1, c.shadow);
      // Front plastic snapback arch with tiny hair peek
      r(8, 2, 4, 2, hair.shadow);
      drawHLine(grid, hx + 8, hy + 2, 4, INK);
      drawHLine(grid, hx + 9, hy + 3, 2, accent);
      // Flat brim sticking back-left with contrast underbrim
      r(-4, 3, 8, 1, c.base);
      r(-4, 4, 7, 1, c.shadow);
      drawHLine(grid, hx - 3, hy + 4, 5, accent);
      break;
    }
    case 'none':
      break;
  }
}

function drawShades(
  grid: PixelGrid,
  style: ShadesStyle,
  palette: PaletteRamp,
  hx: number,
  hy: number,
): void {
  const r = (dx: number, dy: number, w: number, h: number, col: string) =>
    fillRect(grid, hx + dx, hy + dy, w, h, col);
  const px = (dx: number, dy: number, col: string) => setPx(grid, hx + dx, hy + dy, col);
  const lens = '#1f282e';
  const glint = '#b8f0ff';

  // Temple arm hooking toward near ear
  drawHLine(grid, hx + 0, hy + 7, 4, INK);

  switch (style) {
    case 'aviator': {
      drawHLine(grid, hx + 4, hy + 6, 11, GOLD);
      drawHLine(grid, hx + 8, hy + 7, 3, GOLD);
      r(4, 7, 4, 2, lens); r(5, 9, 2, 1, lens);
      r(11, 7, 4, 2, lens); r(12, 9, 2, 1, lens);
      px(5, 7, glint); px(4, 8, glint);
      px(12, 7, glint);
      break;
    }
    case 'square': {
      drawHLine(grid, hx + 3, hy + 6, 13, INK);
      drawHLine(grid, hx + 8, hy + 7, 3, INK);
      r(3, 7, 5, 3, lens);
      r(11, 7, 4, 3, lens);
      r(4, 7, 2, 1, glint); px(4, 8, glint);
      px(12, 7, glint); px(12, 8, glint);
      break;
    }
    case 'round': {
      drawHLine(grid, hx + 8, hy + 7, 3, '#c8c0b4');
      r(4, 7, 4, 2, lens); drawHLine(grid, hx + 5, hy + 6, 2, '#5c5468'); drawHLine(grid, hx + 5, hy + 9, 2, INK);
      r(11, 7, 4, 2, lens); drawHLine(grid, hx + 12, hy + 6, 2, '#5c5468'); drawHLine(grid, hx + 12, hy + 9, 2, INK);
      px(5, 7, glint);
      px(12, 7, glint);
      break;
    }
    case 'sport_visor': {
      r(3, 6, 13, 3, lens);
      drawHLine(grid, hx + 4, hy + 6, 11, palette.secondary);
      drawHLine(grid, hx + 4, hy + 7, 4, glint);
      drawHLine(grid, hx + 10, hy + 7, 2, glint);
      break;
    }
    case 'none':
      break;
  }
}

function drawHeadBack(
  grid: PixelGrid,
  appearance: Appearance,
  skin: SkinPalette,
  hair: ShadeRamp,
  capRamp: ShadeRamp,
  palette: PaletteRamp,
  hx: number,
  hy: number,
  frame: number,
): void {
  const r = (dx: number, dy: number, w: number, h: number, col: string) =>
    fillRect(grid, hx + dx, hy + dy, w, h, col);
  const px = (dx: number, dy: number, col: string) => setPx(grid, hx + dx, hy + dy, col);
  const fullCap = hasFullCap(appearance.cap);

  // Base rounded head fill (skin visible at nape & tiny right cheek edge)
  for (let dy = 0; dy < HEAD_SPANS_BACK.length; dy++) {
    const [l, ri] = HEAD_SPANS_BACK[dy]!;
    drawHLine(grid, hx + l, hy + dy, ri - l + 1, skin.base);
  }
  // Crisp bottom nape separator on back 3/4 head
  r(1, 9, 13, 4, skin.shadow);
  drawHLine(grid, hx + 5, hy + 13, 6, INK);

  // Near-right ear (in NE 3/4 facing away-right, character's right ear is on viewer-right!)
  r(15, 7, 2, 3, skin.base);
  px(15, 8, skin.shadow);
  if (appearance.accessory === 'earring') {
    px(15, 10, GOLD);
    px(16, 10, GOLD_HI);
  }

  // Hair covering back of head
  if (appearance.hair === 'bald') {
    if (!fullCap) {
      r(4, 1, 4, 2, skin.highlight);
      px(5, 1, CREAM);
    }
  } else {
    const isFade = appearance.hair === 'fade' || appearance.hair === 'buzz' || appearance.hair === 'mohawk';
    const coverBottom = appearance.hair === 'dreads' || appearance.hair === 'mullet' ? 12 : isFade ? 8 : 11;
    for (let dy = 0; dy <= coverBottom; dy++) {
      const span = HEAD_SPANS_BACK[dy];
      if (!span) continue;
      const [l, ri] = span;
      // Leave tiny right-side ear/cheek sliver exposed
      const rightStop = dy >= 6 && dy <= 10 ? Math.min(ri, 13) : ri;
      if (rightStop >= l) {
        drawHLine(grid, hx + l, hy + dy, rightStop - l + 1, hair.base);
      }
    }
    // Warm back-of-head crown highlight & lower nape shadow
    r(3, 1, 7, 2, hair.highlight);
    r(1, coverBottom - 1, 12, 2, hair.shadow);
    if (isFade) {
      const fadeMid = blendHex(skin.shadow, hair.base, 0.5);
      r(2, coverBottom + 1, 11, 2, fadeMid);
    }
    if (!fullCap && appearance.hair === 'mohawk') {
      r(6, -3, 3, 2, hair.highlight);
      r(5, -1, 5, 10, hair.base);
      drawVLine(grid, hx + 7, hy - 2, 10, hair.highlight);
    } else if (!fullCap && appearance.hair === 'curly_top') {
      r(3, -2, 10, 2, hair.base);
      r(1, -1, 14, 2, hair.base);
      r(3, -1, 2, 2, hair.highlight);
      r(8, -2, 2, 2, hair.highlight);
    } else if (appearance.hair === 'cornrows') {
      for (const rx of [3, 6, 9, 12]) {
        drawVLine(grid, hx + rx, hy + 1, 8, hair.shadow);
      }
    } else if (appearance.hair === 'dreads') {
      for (const rx of [1, 4, 7, 10, 12]) {
        r(rx, 6, 2, 8 + (rx % 2), rx % 2 === 0 ? hair.base : hair.shadow);
      }
    } else if (appearance.hair === 'mullet') {
      r(1, 10, 11, 5, hair.shadow);
      r(2, 11, 9, 3, hair.base);
    } else if (appearance.hair === 'long_tied') {
      const tie = palette.trim === '#14101f' ? GOLD : palette.trim;
      r(4, 6, 3, 2, tie);
      r(3, 8, 5, 5, hair.base);
      r(4, 13, 3, 1, hair.shadow);
      px(4, 8, hair.highlight);
    }
  }

  // Cap back view
  const c = capRamp;
  const accent = palette.secondary === c.base ? CREAM : palette.secondary;
  switch (appearance.cap) {
    case 'snapback': {
      r(5, -2, 6, 1, c.highlight);
      px(7, -2, accent);
      r(2, -1, 12, 2, c.base);
      r(1, 1, 14, 4, c.base);
      r(3, 0, 4, 1, c.highlight);
      r(0, 5, 16, 1, c.shadow);
      // Iconic snapback back keyhole & strap at back-left
      r(4, 4, 4, 2, hair.shadow);
      drawHLine(grid, hx + 4, hy + 5, 4, accent);
      // Brim peeking out forward-right
      r(14, 3, 5, 2, c.base);
      r(15, 4, 4, 1, accent);
      break;
    }
    case 'fitted': {
      r(5, -2, 6, 1, c.highlight);
      r(2, -1, 12, 2, c.base);
      r(1, 1, 14, 4, c.base);
      r(0, 5, 16, 1, c.shadow);
      r(5, 3, 2, 1, CREAM); // tiny embroidered rear logo
      r(14, 3, 4, 2, c.base);
      break;
    }
    case 'bucket': {
      r(4, -2, 8, 1, c.highlight);
      r(2, -1, 12, 4, c.base);
      r(1, 3, 14, 1, c.shadow);
      r(-2, 4, 20, 2, c.base);
      px(-3, 5, c.shadow);
      px(18, 5, c.shadow);
      break;
    }
    case 'beanie': {
      r(5, -3, 6, 1, c.highlight);
      r(3, -2, 10, 2, c.base);
      r(1, 0, 14, 3, c.base);
      for (const rx of [4, 7, 10, 12]) drawVLine(grid, hx + rx, hy - 1, 4, c.shadow);
      r(0, 3, 16, 2, c.shadow);
      r(1, 3, 14, 1, c.base);
      break;
    }
    case 'durag': {
      r(4, -1, 8, 1, c.highlight);
      r(2, 0, 12, 4, c.base);
      r(1, 3, 14, 2, c.shadow);
      // Broad flowing satin cape down back of head
      r(2, 5, 7, 8, c.base);
      r(3, 6, 2, 6, c.highlight);
      r(2, 12, 7, 2, c.shadow);
      break;
    }
    case 'headband': {
      r(0, 3, 16, 2, c.base);
      const flutter = frame % 2 === 1 ? -1 : 0;
      r(4, 3, 3, 2, c.shadow);
      px(3, 5 + flutter, c.base);
      px(7, 5, c.base);
      break;
    }
    case 'backwards_cap': {
      r(5, -2, 6, 1, c.highlight);
      px(7, -2, accent);
      r(2, -1, 12, 2, c.base);
      r(1, 1, 14, 4, c.base);
      r(0, 5, 16, 1, c.shadow);
      // Brim jutting cleanly back-left toward viewer
      r(-4, 4, 10, 2, c.base);
      drawHLine(grid, hx - 3, hy + 5, 8, accent);
      break;
    }
    case 'none':
      break;
  }

  // Over-ear headphones (back 3/4)
  if (appearance.accessory === 'headphones' && appearance.cap !== 'bucket') {
    const arcY = fullCap ? -2 : -1;
    drawHLine(grid, hx + 3, hy + arcY, 10, '#3b3545');
    r(1, arcY + 1, 2, 2, '#3b3545');
    r(13, arcY + 1, 2, 2, '#3b3545');
    r(15, arcY + 3, 1, 4, '#3b3545');
    r(14, 6, 3, 4, '#3b3545');
    r(15, 7, 2, 2, TEAL);
    px(15, 7, TEAL_HI);
  }
}

function composeBaseGrid(
  appearance: Appearance,
  anim: McAnimState,
  frame: number,
  isBack: boolean,
  station?: StationType,
): PixelGrid {
  const figure = createGrid(MC_GRID_W, MC_GRID_H);
  const m = BODY_METRICS[appearance.body];
  const palette = PALETTE_RAMPS[appearance.palette];
  const skin = makeSkinPalette(appearance.skin);
  const hair = makeWarmRamp(appearance.hairColor || '#2c221b', true, 0.36, 0.34);
  const capRamp = makeWarmRamp(appearance.capColor || palette.secondary, true, 0.28, 0.34);
  const topRamp = makeWarmRamp(appearance.topColor || palette.primary, true, 0.26, 0.32);

  // Cohesive Kairosoft denim/cargo pants & sneakers (bright enough to read inside #2a1d15)
  const rawPants =
    appearance.seed % 3 === 0
      ? blendHex(palette.primary, '#3c4558', 0.68)
      : appearance.seed % 3 === 1
        ? blendHex(palette.secondary, '#4e483c', 0.72)
        : '#403a4c';
  const pants = makeWarmRamp(rawPants, true, 0.22, 0.36);

  const rawShoe =
    appearance.seed % 2 === 0
      ? palette.primary === '#14101f'
        ? CRIMSON
        : palette.primary
      : palette.trim === '#14101f'
        ? '#8c5a44'
        : palette.trim;
  const shoe = makeWarmRamp(rawShoe, true, 0.3, 0.34);

  const pose = computePose(anim, frame, station);
  const hx = m.headX + pose.leanX + pose.headLeanX;
  const hy = m.headY + pose.airY + pose.torsoY + pose.headY;

  if (isBack) {
    // Back 3/4: forward-facing right arm first (partially behind torso), then legs, torso, left arm, head
    drawRightArm(figure, appearance, skin, topRamp, m, anim, frame, pose, true, station);
    drawLegsAndShoes(figure, m, pose, pants, shoe, palette);
    drawTorso(figure, appearance, topRamp, palette, skin, m, pose, true);
    drawTorsoAccessories(figure, appearance.accessory, appearance.cap, palette, m, pose, true);
    drawLeftArm(figure, appearance, skin, topRamp, m, anim, frame, pose, true, station);
    drawHeadBack(figure, appearance, skin, hair, capRamp, palette, hx, hy, frame);
  } else {
    // Front 3/4: far right arm (behind torso when resting/walking), legs, torso, near left arm, head
    const rightArmInFront =
      anim === 'rap' ||
      anim === 'hype' ||
      (anim === 'train' &&
        (station === 'heavy_bag' ||
          station === 'vocal_booth' ||
          station === 'cypher_corner' ||
          station === 'writing_desk'));

    if (!rightArmInFront) {
      drawRightArm(figure, appearance, skin, topRamp, m, anim, frame, pose, false, station);
    }
    drawLegsAndShoes(figure, m, pose, pants, shoe, palette);
    drawTorso(figure, appearance, topRamp, palette, skin, m, pose, false);
    drawTorsoAccessories(figure, appearance.accessory, appearance.cap, palette, m, pose, false);
    drawLeftArm(figure, appearance, skin, topRamp, m, anim, frame, pose, false, station);
    drawHeadFront(figure, appearance, skin, hair, capRamp, palette, anim, frame, hx, hy, station);
    if (rightArmInFront) {
      drawRightArm(figure, appearance, skin, topRamp, m, anim, frame, pose, false, station);
    }
  }

  return applyOutline(figure, MC_OUTLINE_COLOR);
}

function storeCached(key: string, grid: PixelGrid): PixelGrid {
  if (gridCache.size >= MAX_GRID_CACHE) {
    const oldest = gridCache.keys().next().value;
    if (oldest !== undefined) gridCache.delete(oldest);
  }
  gridCache.set(key, grid);
  return grid;
}

/**
 * Deterministically compose a 32x40 true Kairosoft-style chibi MC sprite grid
 * in any of the 4 isometric directions (`se`/`sw` front 3/4, `ne`/`nw` back 3/4).
 * Feet are planted cleanly at `y = 37` with a 1px `#2a1d15` bottom outline at `y = 38`.
 */
export function buildMcSpriteGrid(
  appearance: Appearance,
  anim: McAnimState = 'idle',
  frame = 0,
  station?: StationType,
  dir: IsoDir = 'se',
): PixelGrid {
  const count = getMcFrameCount(anim);
  const safeFrame = ((frame % count) + count) % count;
  const key = getMcFrameKey(appearance, anim, safeFrame, station, dir);
  const cached = gridCache.get(key);
  if (cached) return cached;

  const isMirrored = dir === 'sw' || dir === 'nw';
  const baseDir: IsoDir = dir === 'ne' || dir === 'nw' ? 'ne' : 'se';

  if (isMirrored) {
    const baseGrid = buildMcSpriteGrid(appearance, anim, safeFrame, station, baseDir);
    return storeCached(key, flipGridX(baseGrid));
  }

  const composed = composeBaseGrid(appearance, anim, safeFrame, baseDir === 'ne', station);
  return storeCached(key, composed);
}

import { memo, useState } from 'react';
import type { PixelIconName } from '@/types/media';
import { pixelIconArt } from './roomArt';

export type { PixelIconName };

export interface PixelIconProps {
  name: PixelIconName;
  /** Square display size in CSS pixels (defaults to 16). */
  size?: number;
  className?: string;
  /** Optional accessible label; omit for decorative icons inside labeled buttons. */
  label?: string;
}

const OUTLINE = '#2a1d15';

const PALETTE: Record<string, string> = {
  w: '#fffdf5', // cream-white highlight
  y: '#ffbe2e', // sunny gold
  Y: '#fff2a6', // pale gold gleam
  o: '#c97e10', // amber shadow
  g: '#3cb858', // Kairosoft emerald
  G: '#8cf098', // bright emerald gleam
  d: '#1f7332', // deep emerald shadow
  t: '#148f82', // jeepney teal
  T: '#6be6d6', // bright teal highlight
  b: '#38a1db', // Kairosoft sky blue
  B: '#9ce0ff', // light sky highlight
  n: '#1c5f8a', // deep blue shadow
  r: '#e64545', // coral crimson
  R: '#ff9c8f', // bright coral gleam
  c: '#991f1f', // deep crimson shadow
  p: '#f27c38', // warm mango orange
  s: '#cfd4dc', // bright silver
  S: '#7f8896', // mid silver shadow
  k: '#3f3847', // charcoal steel
  h: '#d99a54', // warm honey wood
  H: '#8f5826', // dark wood shadow
  e: '#d8a47f', // warm kayumanggi skin
  m: '#e8dcc4', // warm parchment shade
};

/**
 * 16x16 pixel-art interior bitmaps ('.' = transparent). A crisp 1px `#2a1d15`
 * 4-cardinal outline is automatically synthesized around filled pixels so
 * fallback glyphs match the shipped `public/assets/art/icons/*.png` pack.
 */
const ICON_MAPS: Record<PixelIconName, readonly string[]> = {
  cash: [
    '................',
    '................',
    '................',
    '..GGGGGGGGGGGG..',
    '.Gggggyyyyggggg.',
    '.GggyYYyyYyyggg.',
    '.GggyyYwwYyyggd.',
    '.Gggyyyyyyyyggd.',
    '.GgggyyYyyygggd.',
    '.Gggggyyyyggggd.',
    '.dddddddddddddd.',
    '..dddddddddddd..',
    '................',
    '................',
    '................',
    '................',
  ],
  fame: [
    '................',
    '................',
    '.......YY.......',
    '..Y...YyyY...Y..',
    '.YyY..yyyy..YyY.',
    '.yyyYyyyyyyYyyy.',
    '.yyyyyYrrYyyyyy.',
    '.yyyyyrRryyyyyy.',
    '..yyyyrrcyyyyy..',
    '..yyyyyyyyyyyy..',
    '..oooooooooooo..',
    '..YYYYYYYYYYYY..',
    '..oooooooooooo..',
    '................',
    '................',
    '................',
  ],
  calendar: [
    '................',
    '....Y......Y....',
    '..rRyrrrrrrYrr..',
    '.rrrrrrrrrrrrrr.',
    '.cccccccccccccc.',
    '.wwwwwwwwwwwwww.',
    '.wwbbwwbbwwbbww.',
    '.wwbbwwbbwwbbww.',
    '.wwwwwwwwwwwwww.',
    '.wwbbwwbbwwrrww.',
    '.wwbbwwbbwwrrww.',
    '.wwwwwwwwwwwwww.',
    '.mmmmmmmmmmmmmm.',
    '................',
    '................',
    '................',
  ],
  play: [
    '................',
    '................',
    '...GG...........',
    '...Ggg..........',
    '...GgggG........',
    '...GgggggG......',
    '...GgggggggG....',
    '...gggggggggg...',
    '...ggggggggdd...',
    '...ggggggdd.....',
    '...ggggdd.......',
    '...ggdd.........',
    '...dd...........',
    '................',
    '................',
    '................',
  ],
  fast: [
    '................',
    '................',
    '................',
    '..B.....B.......',
    '..Bb....Bb......',
    '..Bbb...Bbb.....',
    '..Bbbb..Bbbb....',
    '..bbbbb.bbbbb...',
    '..bbbb..bbbb....',
    '..bbn...bbn.....',
    '..bn....bn......',
    '..n.....n.......',
    '................',
    '................',
    '................',
    '................',
  ],
  pause: [
    '................',
    '................',
    '................',
    '...YYY....YYY...',
    '...Yyy....Yyy...',
    '...Yyy....Yyy...',
    '...yyy....yyy...',
    '...yyy....yyy...',
    '...yyy....yyy...',
    '...yyy....yyy...',
    '...yyo....yyo...',
    '...ooo....ooo...',
    '................',
    '................',
    '................',
    '................',
  ],
  studio: [
    '................',
    '.......pp.......',
    '.....ppppp......',
    '...ppppppppp....',
    '..Rpppppppppp...',
    '.pTTTTTTTTTTTTp.',
    '..tttttttttttt..',
    '..wwbbwwwwhhww..',
    '..wwBBwwwwhhww..',
    '..wwwwwwwwhtww..',
    '..wwwwwwwwhhww..',
    '..mmmmmmmmhhmm..',
    '..HHHHHHHHHHHH..',
    '................',
    '................',
    '................',
  ],
  crew: [
    '................',
    '................',
    '....kkk.........',
    '...keeee...rrr..',
    '...ekeke..reeer.',
    '...eeeee..ekeke.',
    '....eee...eeeee.',
    '..TTTTTTT..eee..',
    '.ttttttttyYYYY..',
    '.ttttttttyyyyyy.',
    '.ttttttttyyyyyy.',
    '.ttttttttyyyyyo.',
    '..tt..tt..yy.yo.',
    '................',
    '................',
    '................',
  ],
  battle: [
    '................',
    '..ws........sw..',
    '..wss......ssw..',
    '...wss....ssw...',
    '....wss..ssw....',
    '.....wssssw.....',
    '......ssss......',
    '.....ssSSss.....',
    '....ss....ss....',
    '...yy......yy...',
    '..ryyr....ryyr..',
    '.oy..r....r..yo.',
    '.o............o.',
    '................',
    '................',
    '................',
  ],
  trophy: [
    '................',
    '....YYYYYYYY....',
    '..yYyyyyyyyyYy..',
    '.y.yyyywyyyyy.y.',
    '.y.yyyywyyyyy.y.',
    '..yyyyyyyyyyyy..',
    '...yyyyyyyyoo...',
    '....yyyyyyoo....',
    '......yyoo......',
    '......yyoo......',
    '.....YYYYoo.....',
    '....HHHHHHHH....',
    '...HhhhYYhhhH...',
    '...HHHHHHHHHH...',
    '................',
    '................',
  ],
  log: [
    '................',
    '................',
    '................',
    '..wwwww..wwwww..',
    '.wwwmww..wwmwww.',
    '.wwwwwr..wwwwww.',
    '.wwwmwr..wwmwww.',
    '.wwwwwr..wwwwww.',
    '.wwwmwr..wwmwww.',
    '.wwwwwy..wwwwww.',
    '.mmmmmm..mmmmmm.',
    '.hhhhhHyyHhhhhh.',
    '..HHHHH..HHHHH..',
    '................',
    '................',
    '................',
  ],
  build: [
    '................',
    '................',
    '.....wwssss.....',
    '....wsssssss....',
    '....ssssSSsss...',
    '.....sSSs..ss...',
    '......hh........',
    '......hhH.......',
    '......hhH.......',
    '.....hhH........',
    '.....hhH........',
    '....hhH.........',
    '....hH..........',
    '................',
    '................',
    '................',
  ],
  expand: [
    '................',
    '................',
    '..YYYY....YYYY..',
    '..Yyy......yyY..',
    '..YyY......YyY..',
    '..Y..y....y..Y..',
    '......GGGG......',
    '......Gggd......',
    '......gggg......',
    '......ggdd......',
    '..Y..y....y..Y..',
    '..YyY......YyY..',
    '..Yyy......yyY..',
    '..YYYY....YYYY..',
    '................',
    '................',
  ],
  staff: [
    '................',
    '.....kkkkkk.....',
    '...kkTTTTTTkk...',
    '..k.TTTTTTTT.k..',
    '..k..eeeeee..k..',
    '.tkk.eekeke.kkt.',
    '.tkk.eeeeee.kkt.',
    '.tkk..eeee..kkt.',
    '..k..bbbbbb..k..',
    '....bbbbbbbb....',
    '...bbBbbbbbbb...',
    '...bbBbbbbbbn...',
    '....nnnnnnnn....',
    '................',
    '................',
    '................',
  ],
  combos: [
    '................',
    '.......YY.......',
    '......YyyY......',
    '.....Yyyy.......',
    '....YyyyYY..r...',
    '...yyyyyyy..Rr..',
    '..yyyyyyy..rRrr.',
    '...ooooyyy..Rr..',
    '..r...yyy...r...',
    '.rRr.yyy........',
    '..r..yyo........',
    '.....yo.........',
    '....yy..........',
    '....o...........',
    '................',
    '................',
  ],
  menu: [
    '................',
    '................',
    '................',
    '..YYYYYYYYYYYY..',
    '..oooooooooooo..',
    '................',
    '..YYYYYYYYYYYY..',
    '..oooooooooooo..',
    '................',
    '..YYYYYYYYYYYY..',
    '..oooooooooooo..',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
  settings: [
    '................',
    '......ssss......',
    '....w.ssss.s....',
    '..wwsswssssss...',
    '...wssssssssS...',
    '..ssssssssssSS..',
    '.sssss....ssSSS.',
    '.ssss......SSSS.',
    '.ssss......SSSS.',
    '.sssss....SSSSS.',
    '..ssssssssSSSS..',
    '...sssSSSSSSS...',
    '..s..SSSSSS..S..',
    '......SSSS......',
    '................',
    '................',
  ],
  bell: [
    '................',
    '.......YY.......',
    '......YyyY......',
    '....YYyyyyyy....',
    '...Yyyyyyyyyy...',
    '...Yyywyyyyyo...',
    '...yyywyyyyyo...',
    '...yyyyyyyyoo...',
    '..yyyyyyyyyyoo..',
    '..yyyyyyyyyyoo..',
    '.YYYYYYYYYYYYoo.',
    '.oooooooooooooo.',
    '......yyyy......',
    '.......oo.......',
    '................',
    '................',
  ],
  save: [
    '................',
    '..BBBBBBBBBB....',
    '..bbssssssbbb...',
    '..bbsswwssbbbb..',
    '..bbssssssbbbb..',
    '..bbbbbbbbbbbb..',
    '..bbbwwwwwwbbb..',
    '..bbbwwwwwwbbb..',
    '..bbbwbbbbwbbb..',
    '..bbbwwwwwwbbb..',
    '..bbbwbbbbwbbb..',
    '..bbbmmmmmmbbb..',
    '..nnnnnnnnnnnn..',
    '................',
    '................',
    '................',
  ],
  sound_on: [
    '................',
    '................',
    '......ss........',
    '.....wss...T....',
    '....wwss....T...',
    '..kkwwss..T..T..',
    '..kkssss...T.T..',
    '..kkssss...T.T..',
    '..kkssSS..T..T..',
    '....ssSS....T...',
    '.....sSS...T....',
    '......SS........',
    '................',
    '................',
    '................',
    '................',
  ],
  sound_off: [
    '................',
    '................',
    '......ss........',
    '.....wss........',
    '....wwss..r..r..',
    '..kkwwss..rrrr..',
    '..kkssss...rr...',
    '..kkssss..rrrr..',
    '..kkssSS..r..r..',
    '....ssSS........',
    '.....sSS........',
    '......SS........',
    '................',
    '................',
    '................',
    '................',
  ],
  mic: [
    '................',
    '........www.....',
    '.......wwsss....',
    '.......wssssS...',
    '.......ssSSsS...',
    '.......TTsssS...',
    '......kkTTSS....',
    '.....kkkkT......',
    '....kkkk........',
    '...kkkk.........',
    '..kkkk..........',
    '..kkk...........',
    '...k............',
    '................',
    '................',
    '................',
  ],
  flame: [
    '................',
    '.......rr.......',
    '......rRrr......',
    '.....rrprrr.....',
    '....rrpprrrr....',
    '...rpppppprrr...',
    '...rppyyppprr...',
    '..rrpyYYypprrr..',
    '..rrpyYYyppprr..',
    '..rrpyyyypprrc..',
    '...rppyyppprcc..',
    '...rrppppprrcc..',
    '....rrrprrrcc...',
    '.....ccccccc....',
    '................',
    '................',
  ],
  star: [
    '................',
    '.......YY.......',
    '......YyyY......',
    '......Yyyy......',
    '.YYYYYyyyyYYYYY.',
    '.Yyywyyyyyyyyyo.',
    '..yyyyyyyyyyoo..',
    '...yyyyyyyyoo...',
    '...yyyyyyyyoo...',
    '..yyyyyyyyyyoo..',
    '..yyyyo..oyyyo..',
    '.yyyyo....oyyyo.',
    '.yyoo......ooyo.',
    '.oo..........oo.',
    '................',
    '................',
  ],
};

interface SvgRect {
  x: number;
  y: number;
  w: number;
  fill: string;
}

const rectCache = new Map<PixelIconName, SvgRect[]>();

function getIconRects(name: PixelIconName): SvgRect[] {
  const cached = rectCache.get(name);
  if (cached) return cached;

  const map = ICON_MAPS[name];
  const h = 16;
  const w = 16;
  const cells: (string | null)[][] = Array.from({ length: h }, (_, y) =>
    Array.from({ length: w }, (__, x) => {
      const ch = map[y]?.[x] ?? '.';
      return ch === '.' ? null : (PALETTE[ch] ?? OUTLINE);
    }),
  );

  // Synthesize crisp 1px 4-cardinal `#2a1d15` outer outline
  const out: (string | null)[][] = cells.map((row) => row.slice());
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (cells[y]![x] === null) continue;
      if (y > 0 && cells[y - 1]![x] === null) out[y - 1]![x] = OUTLINE;
      if (y < h - 1 && cells[y + 1]![x] === null) out[y + 1]![x] = OUTLINE;
      if (x > 0 && cells[y]![x - 1] === null) out[y]![x - 1] = OUTLINE;
      if (x < w - 1 && cells[y]![x + 1] === null) out[y]![x + 1] = OUTLINE;
    }
  }

  // Run-length merge horizontal spans for compact SVG output
  const rects: SvgRect[] = [];
  for (let y = 0; y < h; y++) {
    let x = 0;
    while (x < w) {
      const fill = out[y]![x];
      if (!fill) {
        x++;
        continue;
      }
      let run = 1;
      while (x + run < w && out[y]![x + run] === fill) run++;
      rects.push({ x, y, w: run, fill });
      x += run;
    }
  }

  rectCache.set(name, rects);
  return rects;
}

/**
 * Crisp 16x16 Kairosoft-style pixel HUD icon.
 * Renders the shipped PNG from `public/assets/art/icons/<name>.png` when
 * available, falling back to a matching 16x16 outlined pixel-art SVG glyph.
 */
export const PixelIcon = memo(function PixelIcon({
  name,
  size = 16,
  className,
  label,
}: PixelIconProps) {
  const src = pixelIconArt(name);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const useImg = Boolean(src) && failedSrc !== src;
  const mergedClass = className ? `pixel select-none ${className}` : 'pixel select-none';
  const baseStyle = {
    width: size,
    height: size,
    display: 'inline-block',
    verticalAlign: 'middle',
    flexShrink: 0,
    imageRendering: 'pixelated' as const,
  };

  if (useImg && src) {
    return (
      <img
        src={src}
        alt={label ?? ''}
        aria-hidden={label ? undefined : true}
        width={size}
        height={size}
        draggable={false}
        onError={() => setFailedSrc(src)}
        className={mergedClass}
        style={{ ...baseStyle, objectFit: 'contain' }}
      />
    );
  }

  const rects = getIconRects(name);
  return (
    <svg
      viewBox="0 0 16 16"
      width={size}
      height={size}
      shapeRendering="crispEdges"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
      className={mergedClass}
      style={baseStyle}
    >
      {label ? <title>{label}</title> : null}
      {rects.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w} height={1} fill={r.fill} />
      ))}
    </svg>
  );
});

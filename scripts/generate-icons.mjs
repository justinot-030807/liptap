// Generates valid placeholder pixel-art PWA icons with zero dependencies.
// Output: public/icons/icon-192.png, icon-512.png, icon-maskable-512.png,
//         apple-touch-icon.png, public/favicon.ico, public/favicon.svg
// art-audio may replace these with polished art later (keep the same paths/sizes).
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pub = join(root, 'public');
mkdirSync(join(pub, 'icons'), { recursive: true });

// 16x16 pixel mic. Palette keys:
// . bg plum, g gold, G gold-dark, w cream highlight, k ink, r crimson, s steel, S steel-dark
const PALETTE = {
  '.': [0x14, 0x10, 0x1f],
  g: [0xf2, 0xb6, 0x32],
  G: [0xb9, 0x83, 0x1a],
  w: [0xf6, 0xec, 0xd8],
  k: [0x0b, 0x08, 0x12],
  r: [0xe8, 0x38, 0x4f],
  s: [0x9a, 0x92, 0xad],
  S: [0x5c, 0x55, 0x70],
};
const GRID = [
  '................',
  '......kkkk......',
  '.....kswsSk.....',
  '....kswssSSk....',
  '....ksssSSSk....',
  '....kSsSsSSk....',
  '.....kSSSSk.....',
  '......kggk......',
  '......kgGk......',
  '......kgGk......',
  '......krrk......',
  '......kgGk......',
  '......kgGk......',
  '......kGGk......',
  '.......kk.......',
  '................',
];

function crc32(buf) {
  let c;
  const table = crc32.table ?? (crc32.table = Array.from({ length: 256 }, (_, n) => {
    c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  }));
  let crc = 0xffffffff;
  for (const b of buf) crc = table[(crc ^ b) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

/** Render the grid into an RGBA PNG of `size` px with `pad` fraction of padding (for maskable safe zone). */
function renderPng(size, pad = 0.1) {
  const inner = Math.floor(size * (1 - pad * 2));
  const cell = Math.max(1, Math.floor(inner / 16));
  const art = cell * 16;
  const off = Math.floor((size - art) / 2);
  const bg = PALETTE['.'];
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter: none
    for (let x = 0; x < size; x++) {
      let color = bg;
      const gx = Math.floor((x - off) / cell);
      const gy = Math.floor((y - off) / cell);
      if (gx >= 0 && gx < 16 && gy >= 0 && gy < 16) color = PALETTE[GRID[gy][gx]] ?? bg;
      const i = rowStart + 1 + x * 4;
      raw[i] = color[0];
      raw[i + 1] = color[1];
      raw[i + 2] = color[2];
      raw[i + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** ICO container wrapping a single PNG image (valid since Windows Vista). */
function pngToIco(png, size) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(1, 4);
  const entry = Buffer.alloc(16);
  entry[0] = size >= 256 ? 0 : size;
  entry[1] = size >= 256 ? 0 : size;
  entry[2] = 0;
  entry[3] = 0;
  entry.writeUInt16LE(1, 4);
  entry.writeUInt16LE(32, 6);
  entry.writeUInt32LE(png.length, 8);
  entry.writeUInt32LE(22, 12);
  return Buffer.concat([header, entry, png]);
}

function svg() {
  const rects = [];
  GRID.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch === '.') return;
      const [r, g, b] = PALETTE[ch];
      rects.push(`<rect x="${x}" y="${y}" width="1" height="1" fill="rgb(${r},${g},${b})"/>`);
    }),
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges"><rect width="16" height="16" rx="2" fill="#14101f"/>${rects.join('')}</svg>\n`;
}

writeFileSync(join(pub, 'icons', 'icon-192.png'), renderPng(192, 0.06));
writeFileSync(join(pub, 'icons', 'icon-512.png'), renderPng(512, 0.06));
writeFileSync(join(pub, 'icons', 'icon-maskable-512.png'), renderPng(512, 0.2));
writeFileSync(join(pub, 'icons', 'apple-touch-icon.png'), renderPng(180, 0.1));
writeFileSync(join(pub, 'favicon.ico'), pngToIco(renderPng(32, 0), 32));
writeFileSync(join(pub, 'favicon.svg'), svg());
console.log('LIPTAP icons generated in public/icons + favicon.ico/svg');

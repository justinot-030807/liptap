import { useEffect, useRef, useState } from 'react';
import { useRoomImage, venueArt } from './roomArt';
import { createRng } from '@/lib/rng';
import type { VenueBackdropProps } from '@/types/media';

const W = 240;
const H = 120;
const CANVAS_H = 240;

function drawPixelRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawSpotCone(
  ctx: CanvasRenderingContext2D,
  topX: number,
  topY: number,
  bottomX: number,
  bottomY: number,
  halfWidth: number,
  color: string,
): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(topX - 2, topY);
  ctx.lineTo(topX + 2, topY);
  ctx.lineTo(bottomX + halfWidth, bottomY);
  ctx.lineTo(bottomX - halfWidth, bottomY);
  ctx.closePath();
  ctx.fill();
}

function renderCourt(ctx: CanvasRenderingContext2D, beat: number, hype: number): void {
  drawPixelRect(ctx, 0, 0, W, 94, '#99cabb');
  drawPixelRect(ctx, 0, 37, W, 46, '#cbd9a6');
  // Low houses and shop windows across the court
  const buildings = [
    [0, 44, 34, 50, '#dfb470'],
    [34, 36, 42, 58, '#d4ab76'],
    [76, 48, 36, 46, '#ecd3a2'],
    [128, 42, 38, 52, '#e6be8e'],
    [166, 34, 38, 60, '#d0aa73'],
    [204, 46, 36, 48, '#e2b98a'],
  ] as const;
  for (const [bx, by, bw, bh, col] of buildings) {
    drawPixelRect(ctx, bx, by, bw, bh, col);
    drawPixelRect(ctx, bx, by, bw, 3, '#a45330');
    for (let wy = by + 6; wy < 82; wy += 8) {
      for (let wx = bx + 5; wx < bx + bw - 6; wx += 7) {
        if ((wx + wy) % 3 !== 0) {
          drawPixelRect(ctx, wx, wy, 3, 4, (wx + wy) % 5 === 0 ? '#f9de85' : '#607c69');
        }
      }
    }
  }
  for (const [x, y] of [[8, 30], [56, 21], [150, 24], [205, 18]]) {
    drawPixelRect(ctx, x!, y!, 22, 3, '#e8edd3');
    drawPixelRect(ctx, x! + 4, y! - 3, 12, 3, '#e8edd3');
  }

  // Corrugated barangay covered-court roof rafters
  drawPixelRect(ctx, 0, 0, W, 8, '#784532');
  drawPixelRect(ctx, 0, 8, W, 2, '#af653b');
  for (let rx = 12; rx < W; rx += 32) {
    drawPixelRect(ctx, rx, 8, 2, 14, '#784532');
  }

  // Basketball hoop & backboard in center background
  drawPixelRect(ctx, 118, 26, 4, 48, '#285449');
  drawPixelRect(ctx, 106, 22, 28, 18, '#f6ecd8');
  drawPixelRect(ctx, 108, 24, 24, 14, '#e0d8ba');
  drawPixelRect(ctx, 114, 28, 12, 8, '#ac482e');
  drawPixelRect(ctx, 116, 30, 8, 5, '#e0d8ba');
  drawPixelRect(ctx, 115, 36, 10, 2, '#f29a32'); // orange rim

  // Warm sodium-vapor street lamps casting amber cones
  const lampPositions = [38, 202];
  for (const lx of lampPositions) {
    drawPixelRect(ctx, lx - 1, 12, 2, 80, '#285449');
    drawPixelRect(ctx, lx - 4, 14, 8, 4, '#285449');
    drawPixelRect(ctx, lx - 3, 18, 6, 3, '#f2b632');
    drawPixelRect(ctx, lx - 2, 19, 4, 2, '#fff6e8');
    const pulseAlpha = beat % 2 === 0 ? 'rgba(242, 182, 50, 0.14)' : 'rgba(242, 182, 50, 0.10)';
    drawSpotCone(ctx, lx, 21, lx, 100, 34, pulseAlpha);
  }

  // Extra hype rim glow
  if (Math.abs(hype) > 20) {
    const col = hype > 0 ? 'rgba(60, 196, 184, 0.14)' : 'rgba(232, 56, 79, 0.14)';
    drawSpotCone(ctx, hype > 0 ? 52 : 188, 10, hype > 0 ? 64 : 176, 102, 42, col);
  }
}

function renderBar(ctx: CanvasRenderingContext2D, beat: number, hype: number): void {
  // Brick basement walls
  drawPixelRect(ctx, 0, 0, W, 94, '#1b1426');
  for (let by = 6; by < 92; by += 6) {
    const offset = (by / 6) % 2 === 0 ? 0 : 6;
    for (let bx = offset; bx < W; bx += 12) {
      drawPixelRect(ctx, bx, by, 10, 4, (bx + by) % 24 === 0 ? '#2b1c30' : '#24182b');
    }
  }

  // Pillars & shelves
  drawPixelRect(ctx, 18, 0, 14, 94, '#14101f');
  drawPixelRect(ctx, 208, 0, 14, 94, '#14101f');
  drawPixelRect(ctx, 44, 52, 48, 3, '#4e311a');
  drawPixelRect(ctx, 148, 52, 48, 3, '#4e311a');
  for (let sx = 48; sx < 88; sx += 7) {
    drawPixelRect(ctx, sx, 44, 4, 8, sx % 14 === 0 ? '#3cc4b8' : '#f2b632');
  }

  // Neon "LIPTAP" pixel sign at center back
  drawPixelRect(ctx, 88, 22, 64, 22, '#14101f');
  drawPixelRect(ctx, 89, 23, 62, 20, beat % 2 === 0 ? '#e8384f' : '#f2b632');
  drawPixelRect(ctx, 91, 25, 58, 16, '#14101f');
  // Stylized pixel bars inside neon box
  drawPixelRect(ctx, 98, 29, 10, 8, '#f2b632');
  drawPixelRect(ctx, 112, 29, 14, 8, '#3cc4b8');
  drawPixelRect(ctx, 130, 29, 12, 8, '#e8384f');

  // Hanging Edison bulbs
  for (const bx of [54, 90, 150, 186]) {
    drawPixelRect(ctx, bx, 0, 1, 14, '#3a3056');
    drawPixelRect(ctx, bx - 2, 14, 5, 4, '#f2b632');
    drawPixelRect(ctx, bx - 1, 15, 3, 2, '#fff6e8');
    drawSpotCone(ctx, bx, 18, bx, 95, 22, 'rgba(242, 182, 50, 0.11)');
  }

  if (Math.abs(hype) > 25) {
    drawPixelRect(ctx, 0, 0, W, 94, hype > 0 ? 'rgba(60, 196, 184, 0.08)' : 'rgba(232, 56, 79, 0.08)');
  }
}

function renderClub(ctx: CanvasRenderingContext2D, beat: number, hype: number): void {
  // Makati courtyard night wall
  drawPixelRect(ctx, 0, 0, W, 94, '#161124');
  // Corrugated metal upper fence + brick graffiti wall
  drawPixelRect(ctx, 0, 20, W, 74, '#241d38');
  for (let gx = 0; gx < W; gx += 4) {
    drawPixelRect(ctx, gx, 20, 2, 24, '#2c2442');
  }

  // Graffiti mural blocks in LIPTAP palette
  drawPixelRect(ctx, 36, 46, 54, 24, '#1f1930');
  drawPixelRect(ctx, 40, 50, 18, 14, '#3cc4b8');
  drawPixelRect(ctx, 54, 54, 16, 12, '#f2b632');
  drawPixelRect(ctx, 68, 48, 18, 16, '#e8384f');

  drawPixelRect(ctx, 150, 46, 54, 24, '#1f1930');
  drawPixelRect(ctx, 154, 50, 20, 14, '#e8384f');
  drawPixelRect(ctx, 172, 52, 14, 14, '#f2b632');
  drawPixelRect(ctx, 184, 48, 16, 16, '#3cc4b8');

  // Overhead truss & festoon string lights
  drawPixelRect(ctx, 0, 10, W, 4, '#3a3056');
  for (let lx = 14; lx < W; lx += 16) {
    const lit = (lx / 16 + beat) % 2 === 0;
    drawPixelRect(ctx, lx, 14, 3, 3, lit ? '#f2b632' : '#f6ecd8');
  }

  // Twin PA speaker stacks pulsing to beat
  const bump = beat % 2 === 0 ? 1 : 0;
  for (const sx of [10, 206]) {
    drawPixelRect(ctx, sx, 42, 24, 48, '#14101f');
    drawPixelRect(ctx, sx + 2, 44, 20, 44, '#1f1930');
    drawPixelRect(ctx, sx + 5 - bump, 48 - bump, 14 + bump * 2, 14 + bump * 2, '#2c2442');
    drawPixelRect(ctx, sx + 8, 51, 8, 8, '#3cc4b8');
    drawPixelRect(ctx, sx + 5 - bump, 68 - bump, 14 + bump * 2, 16 + bump * 2, '#2c2442');
    drawPixelRect(ctx, sx + 8, 72, 8, 8, '#f2b632');
  }

  if (Math.abs(hype) > 20) {
    drawSpotCone(
      ctx,
      120,
      14,
      120 + hype * 0.4,
      98,
      54,
      hype > 0 ? 'rgba(60, 196, 184, 0.14)' : 'rgba(232, 56, 79, 0.14)',
    );
  }
}

function renderTent(ctx: CanvasRenderingContext2D, beat: number, hype: number): void {
  // Metrotent giant arched canopy
  drawPixelRect(ctx, 0, 0, W, 94, '#171226');
  for (let i = 0; i < 6; i++) {
    drawPixelRect(ctx, 0, i * 4, W, 2, i % 2 === 0 ? '#2c2442' : '#221b35');
  }
  // Steel canopy truss V-beams
  drawPixelRect(ctx, 24, 0, 3, 92, '#3a3056');
  drawPixelRect(ctx, 213, 0, 3, 92, '#3a3056');

  // Dual LED stage jumbotrons with animated equalizer bars!
  const screens = [38, 154];
  for (const sx of screens) {
    drawPixelRect(ctx, sx, 22, 48, 32, '#14101f');
    drawPixelRect(ctx, sx + 2, 24, 44, 28, '#1f1930');
    for (let bar = 0; bar < 7; bar++) {
      const hVal = 6 + ((bar * 5 + beat * 7) % 18);
      const col = bar % 3 === 0 ? '#f2b632' : bar % 2 === 0 ? '#3cc4b8' : '#e8384f';
      drawPixelRect(ctx, sx + 5 + bar * 6, 49 - hVal, 4, hVal, col);
    }
  }

  // Stage spotlight beams
  drawSpotCone(ctx, 64, 6, 72, 98, 28, 'rgba(60, 196, 184, 0.16)');
  drawSpotCone(ctx, 176, 6, 168, 98, 28, 'rgba(232, 56, 79, 0.16)');
  if (Math.abs(hype) > 35) {
    drawSpotCone(ctx, 120, 4, 120, 98, 42, 'rgba(242, 182, 50, 0.16)');
  }
}

function renderDome(ctx: CanvasRenderingContext2D, beat: number, hype: number): void {
  // Cuneta Astrodome sweeping ribbed ceiling + tiered bleachers
  drawPixelRect(ctx, 0, 0, W, 94, '#14101f');
  for (let r = 0; r < 5; r++) {
    drawPixelRect(ctx, 20 + r * 12, r * 5, W - (40 + r * 24), 2, '#2c2442');
  }
  // Upper bleacher tiers with tiny crowd dots
  drawPixelRect(ctx, 0, 38, W, 38, '#1b152b');
  for (let row = 42; row < 74; row += 6) {
    drawPixelRect(ctx, 0, row, W, 2, '#2c2442');
    for (let cx = 6; cx < W - 6; cx += 5) {
      const lit = (cx + row + beat) % 7 === 0;
      drawPixelRect(ctx, cx, row - 2, 2, 2, lit ? '#f2b632' : '#4a3f6b');
    }
  }

  // Sweeping spotlight beams
  const sweep = (beat % 4) - 1.5;
  drawSpotCone(ctx, 48, 8, 82 + sweep * 14, 98, 26, 'rgba(60, 196, 184, 0.16)');
  drawSpotCone(ctx, 192, 8, 158 - sweep * 14, 98, 26, 'rgba(232, 56, 79, 0.16)');
  if (Math.abs(hype) > 25) {
    drawSpotCone(ctx, 120, 6, 120, 98, 36, 'rgba(242, 182, 50, 0.14)');
  }
}

function renderArena(ctx: CanvasRenderingContext2D, beat: number, hype: number): void {
  // Araneta Coliseum — The Big Dome!
  drawPixelRect(ctx, 0, 0, W, 94, '#120d1c');
  // Grand radial steel ceiling ribs
  for (let rx = 10; rx < W; rx += 22) {
    drawPixelRect(ctx, rx, 0, 2, 28, '#2c2442');
  }
  drawPixelRect(ctx, 0, 26, W, 3, '#3a3056');

  // Championship Gold Banners hanging from rafters
  for (const bx of [30, 64, 172, 206]) {
    drawPixelRect(ctx, bx, 12, 10, 18, '#b9831a');
    drawPixelRect(ctx, bx + 2, 14, 6, 12, '#f2b632');
  }

  // Center overhead Jumbotron cube!
  drawPixelRect(ctx, 96, 8, 48, 24, '#14101f');
  drawPixelRect(ctx, 98, 10, 44, 20, '#241d38');
  drawPixelRect(ctx, 102, 14, 36, 12, beat % 2 === 0 ? '#f2b632' : '#3cc4b8');
  drawPixelRect(ctx, 106, 17, 28, 6, '#14101f');

  // Massive multi-tier stadium bleachers filled with phone lights & fans
  drawPixelRect(ctx, 0, 34, W, 48, '#1a1428');
  for (let row = 38; row < 80; row += 5) {
    drawPixelRect(ctx, 0, row, W, 1, '#2a2240');
    for (let cx = 4; cx < W - 4; cx += 4) {
      const flash = (cx * 3 + row + beat * 5) % 19 === 0;
      drawPixelRect(ctx, cx, row - 2, 2, 2, flash ? '#fff6e8' : '#3a3056');
    }
  }

  // Volumetric crossing arena beams
  const swing = (beat % 4) - 1.5;
  drawSpotCone(ctx, 32, 12, 92 + swing * 12, 100, 30, 'rgba(60, 196, 184, 0.17)');
  drawSpotCone(ctx, 208, 12, 148 - swing * 12, 100, 30, 'rgba(232, 56, 79, 0.17)');
  drawSpotCone(ctx, 120, 32, 120, 100, 48, 'rgba(242, 182, 50, 0.15)');

  // Camera flash pops in crowd when hype is high!
  if (Math.abs(hype) > 30) {
    const rng = createRng(beat * 97 + Math.round(hype));
    const flashes = Math.min(8, Math.floor(Math.abs(hype) / 14));
    for (let f = 0; f < flashes; f++) {
      const fx = rng.int(8, W - 10);
      const fy = rng.int(36, 78);
      drawPixelRect(ctx, fx, fy, 3, 1, '#fff6e8');
      drawPixelRect(ctx, fx + 1, fy - 1, 1, 3, '#f2b632');
    }
  }
}

function renderCrowdAndStage(ctx: CanvasRenderingContext2D, beat: number, hype: number, court: boolean): void {
  const clampedHype = Math.max(-100, Math.min(100, hype));
  const hypeEnergy = Math.abs(clampedHype) / 100;

  // Back row of crowd silhouettes (y ~ 76..96)
  for (let x = 2; x < W - 6; x += 8) {
    const sideLean = x < W / 2 ? Math.max(0, clampedHype) / 100 : Math.max(0, -clampedHype) / 100;
    const bounce = (beat + Math.floor(x / 8)) % 2 === 0 ? Math.round(1 + sideLean * 2) : 0;
    const cy = 80 - bounce;
    drawPixelRect(ctx, x + 1, cy, 3, 1, '#312430');
    drawPixelRect(ctx, x, cy + 1, 5, 3, '#241d28');
    drawPixelRect(ctx, x + 1, cy + 4, 3, 2, '#211b25');
    drawPixelRect(ctx, x - 1, cy + 5, 7, 11, '#181325');
    if (hypeEnergy > 0.35 && (x + beat) % 3 === 0) {
      // Raised cheering hand!
      drawPixelRect(ctx, x + 5, cy - 3, 2, 6, '#241d38');
    }
  }

  // Front row of crowd silhouettes (darker, crisp foreground framing)
  for (let x = 6; x < W - 6; x += 11) {
    const sideBoost = x < W / 2 ? Math.max(0, clampedHype) / 100 : Math.max(0, -clampedHype) / 100;
    const jump =
      hypeEnergy > 0.25 && (beat + x) % 2 === 0 ? Math.round(1 + sideBoost * 3) : beat % 2 === 0 ? 1 : 0;
    const cy = 84 - jump;
    drawPixelRect(ctx, x + 1, cy, 4, 1, '#403036');
    drawPixelRect(ctx, x, cy + 1, 6, 4, '#211b25');
    drawPixelRect(ctx, x + 1, cy + 5, 4, 2, '#211b25');
    if (x % 2 === 0) drawPixelRect(ctx, x - 1, cy + 1, 5, 1, '#483639');
    drawPixelRect(ctx, x - 2, cy + 6, 10, 12, '#0f0b18');
    // Subtle rim highlight matching which side owns the hype!
    if (clampedHype > 15 && x < W / 2) {
      drawPixelRect(ctx, x + 1, cy, 4, 1, '#3cc4b8');
    } else if (clampedHype < -15 && x >= W / 2) {
      drawPixelRect(ctx, x + 1, cy, 4, 1, '#e8384f');
    }
    if (hypeEnergy > 0.45 && (Math.floor(x / 11) + beat) % 2 === 0) {
      drawPixelRect(ctx, x - 2, cy - 4, 2, 7, '#14101f');
      drawPixelRect(ctx, x + 6, cy - 4, 2, 7, '#14101f');
    }
  }

  // Stage platform deck (y = 96..120)
  drawPixelRect(ctx, 0, 96, W, 2, '#f2b632'); // sodium-gold stage lip
  drawPixelRect(ctx, 0, 98, W, 22, court ? '#ad583a' : '#3c2928');
  drawPixelRect(ctx, 0, 105, W, 1, court ? '#e0aa6d' : '#584033');
  drawPixelRect(ctx, 0, 113, W, 1, court ? '#d69b60' : '#584033');

  // Side A (Teal) and Side B (Crimson) corner floor markers
  drawPixelRect(ctx, 18, 101, 56, 3, '#3cc4b8');
  drawPixelRect(ctx, W - 74, 101, 56, 3, '#e8384f');
  // Center ring marker
  drawPixelRect(ctx, 114, 102, 12, 2, '#f2b632');
}

/**
 * Pixel-art FlipTop venue backdrop renderer supporting all 6 venue tiers
 * (`court`, `bar`, `club`, `tent`, `dome`, `arena`) with reactive crowd & beat lighting.
 */
export function VenueBackdrop({
  backdrop,
  hype = 0,
  beatPhase = 0,
  className, reducedMotion = false, paused = false, impact,
}: VenueBackdropProps & { reducedMotion?: boolean; paused?: boolean; impact?: string }) {
  const art = useRoomImage(venueArt(backdrop), import.meta.env.BASE_URL + 'assets/art/barangay-night.webp');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [aspect, setAspect] = useState(2);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry && entry.contentRect.height) setAspect(entry.contentRect.width / entry.contentRect.height);
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);
  const [crowdFrame, setCrowdFrame] = useState(0);
  const [burst, setBurst] = useState(0);
  useEffect(() => {
    if (reducedMotion || paused || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => setCrowdFrame(f => (f + 1) % 240), 420 - Math.abs(hype) * 2);
    return () => clearInterval(timer);
  }, [hype, reducedMotion, paused]);
  useEffect(() => {
    if (!impact) { setBurst(0); return; }
    if (reducedMotion || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    setBurst(1);
    const timers = [2, 3, 0].map((value, i) => window.setTimeout(() => setBurst(value), 70 * (i + 1)));
    return () => { timers.forEach(clearTimeout); };
  }, [impact, reducedMotion]);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.imageSmoothingEnabled = false;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    const beat = reducedMotion || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0 : Math.floor(beatPhase);

    if (art) {
      const scale = Math.max(canvas.width / art.width, canvas.height / art.height);
      const drawW = art.width * scale;
      const drawH = art.height * scale;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(art, (canvas.width - drawW) / 2, (canvas.height - drawH) * 0.24, drawW, drawH);
      ctx.restore();
      const swing = Math.sin(beat * Math.PI / 4) * 12;
      drawSpotCone(ctx, 36, 0, 60 + swing, 102, 27, 'rgba(255,201,96,.18)');
      drawSpotCone(ctx, 204, 0, 180 - swing, 102, 28, 'rgba(255,237,184,.16)');
    } else switch (backdrop) {
      case 'court':
        renderCourt(ctx, beat, hype);
        break;
      case 'bar':
        renderBar(ctx, beat, hype);
        break;
      case 'club':
        renderClub(ctx, beat, hype);
        break;
      case 'tent':
        renderTent(ctx, beat, hype);
        break;
      case 'dome':
        renderDome(ctx, beat, hype);
        break;
      case 'arena':
        renderArena(ctx, beat, hype);
        break;
    }

    renderCrowdAndStage(ctx, crowdFrame, hype, backdrop === 'court');
    if (burst) {
      if (burst === 1) drawPixelRect(ctx, 0, 0, W, H, 'rgba(255,233,164,.15)');
      for (let i = 0; i < 18; i++) {
        const x = (i * 39 + burst * (i % 7)) % W;
        const y = 20 + ((i * 29) % 66) - burst * 2;
        drawPixelRect(ctx, x, y, i % 3 === 0 ? 3 : 1, 1, '#ffdf91');
      }
    }
  }, [backdrop, hype, beatPhase, art, reducedMotion, crowdFrame, burst, aspect]);

  return (
    <canvas
      ref={canvasRef}
      width={Math.max(1, Math.round(aspect * CANVAS_H))}
      height={CANVAS_H}
      aria-hidden="true"
      className={className ? `pixel block w-full h-full select-none ${className}` : 'pixel block w-full h-full select-none'}
      style={{ imageRendering: 'pixelated', transform: burst === 1 ? 'translateX(2px) scale(1.02)' : undefined }}
    />
  );
}

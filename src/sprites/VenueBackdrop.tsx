import { useMotionAllowed } from '@/lib/pageActivity';
import { useEffect, useRef, useState } from 'react';
import { useRoomImage, venueArt } from './roomArt';
import { createRng } from '@/lib/rng';
import type { VenueBackdropProps } from '@/types/media';
import type { VenueDef } from '@/types/game';

const W = 240;
const H = 120;
const CANVAS_H = 240;
const RAIL_Y = 85;
const STAGE_TOP_Y = 86;
const FOOT_LINE_Y = 103;

const SKIN_TONES = ['#f2c8a2', '#e0ab7d', '#c98e5f', '#b07449', '#8f5834', '#f6d5b8'] as const;
const SHIRT_COLORS = [
  '#239b8e',
  '#f2b632',
  '#e04e53',
  '#459ad6',
  '#56b35b',
  '#f2e3c2',
  '#d97b38',
  '#6c7a89',
  '#c94d72',
  '#8c6548',
] as const;
const HAIR_COLORS = ['#1d1410', '#2b1e16', '#3d281b', '#191922'] as const;
const CAP_COLORS = ['#e04e53', '#1d8a7e', '#f2b632', '#388cc7', '#f5ebd1', '#403845', '#d96b27'] as const;

const FLOOR_TONES: Record<VenueDef['backdrop'], { top: string; bottom: string; line: string; rim: string; tint: string }> = {
  court: { top: '#8f462d', bottom: '#5b2a1b', line: '#e9b970', rim: '#f5d388', tint: 'rgba(22, 12, 10, 0.24)' },
  bar: { top: '#5d3820', bottom: '#361e11', line: '#c98e4b', rim: '#f0c47a', tint: 'rgba(20, 11, 8, 0.32)' },
  club: { top: '#5c4b41', bottom: '#332926', line: '#b59d88', rim: '#ebd19c', tint: 'rgba(18, 12, 18, 0.30)' },
  tent: { top: '#5a3a26', bottom: '#2f1c14', line: '#c79558', rim: '#f2ca80', tint: 'rgba(16, 12, 20, 0.36)' },
  dome: { top: '#6d3e24', bottom: '#3f2214', line: '#d9a45f', rim: '#f5d388', tint: 'rgba(16, 11, 20, 0.34)' },
  arena: { top: '#62391f', bottom: '#321a0e', line: '#e0ad5c', rim: '#ffd670', tint: 'rgba(14, 10, 18, 0.38)' },
};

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

  drawPixelRect(ctx, 0, 0, W, 8, '#784532');
  drawPixelRect(ctx, 0, 8, W, 2, '#af653b');
  for (let rx = 12; rx < W; rx += 32) {
    drawPixelRect(ctx, rx, 8, 2, 14, '#784532');
  }

  drawPixelRect(ctx, 118, 26, 4, 48, '#285449');
  drawPixelRect(ctx, 106, 22, 28, 18, '#f6ecd8');
  drawPixelRect(ctx, 108, 24, 24, 14, '#e0d8ba');
  drawPixelRect(ctx, 114, 28, 12, 8, '#ac482e');
  drawPixelRect(ctx, 116, 30, 8, 5, '#e0d8ba');
  drawPixelRect(ctx, 115, 36, 10, 2, '#f29a32');

  for (const lx of [38, 202]) {
    drawPixelRect(ctx, lx - 1, 12, 2, 80, '#285449');
    drawPixelRect(ctx, lx - 4, 14, 8, 4, '#285449');
    drawPixelRect(ctx, lx - 3, 18, 6, 3, '#f2b632');
    drawPixelRect(ctx, lx - 2, 19, 4, 2, '#fff6e8');
    const pulseAlpha = beat % 2 === 0 ? 'rgba(242, 182, 50, 0.14)' : 'rgba(242, 182, 50, 0.10)';
    drawSpotCone(ctx, lx, 21, lx, 100, 34, pulseAlpha);
  }

  if (Math.abs(hype) > 20) {
    const col = hype > 0 ? 'rgba(60, 196, 184, 0.14)' : 'rgba(232, 56, 79, 0.14)';
    drawSpotCone(ctx, hype > 0 ? 52 : 188, 10, hype > 0 ? 64 : 176, 102, 42, col);
  }
}

function renderBar(ctx: CanvasRenderingContext2D, beat: number, hype: number): void {
  drawPixelRect(ctx, 0, 0, W, 94, '#1b1426');
  for (let by = 6; by < 92; by += 6) {
    const offset = (by / 6) % 2 === 0 ? 0 : 6;
    for (let bx = offset; bx < W; bx += 12) {
      drawPixelRect(ctx, bx, by, 10, 4, (bx + by) % 24 === 0 ? '#2b1c30' : '#24182b');
    }
  }
  drawPixelRect(ctx, 18, 0, 14, 94, '#14101f');
  drawPixelRect(ctx, 208, 0, 14, 94, '#14101f');
  drawPixelRect(ctx, 44, 52, 48, 3, '#4e311a');
  drawPixelRect(ctx, 148, 52, 48, 3, '#4e311a');
  for (let sx = 48; sx < 88; sx += 7) {
    drawPixelRect(ctx, sx, 44, 4, 8, sx % 14 === 0 ? '#3cc4b8' : '#f2b632');
  }
  drawPixelRect(ctx, 88, 22, 64, 22, '#14101f');
  drawPixelRect(ctx, 89, 23, 62, 20, beat % 2 === 0 ? '#e8384f' : '#f2b632');
  drawPixelRect(ctx, 91, 25, 58, 16, '#14101f');
  drawPixelRect(ctx, 98, 29, 10, 8, '#f2b632');
  drawPixelRect(ctx, 112, 29, 14, 8, '#3cc4b8');
  drawPixelRect(ctx, 130, 29, 12, 8, '#e8384f');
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
  drawPixelRect(ctx, 0, 0, W, 94, '#161124');
  drawPixelRect(ctx, 0, 20, W, 74, '#241d38');
  for (let gx = 0; gx < W; gx += 4) {
    drawPixelRect(ctx, gx, 20, 2, 24, '#2c2442');
  }
  drawPixelRect(ctx, 36, 46, 54, 24, '#1f1930');
  drawPixelRect(ctx, 40, 50, 18, 14, '#3cc4b8');
  drawPixelRect(ctx, 54, 54, 16, 12, '#f2b632');
  drawPixelRect(ctx, 68, 48, 18, 16, '#e8384f');
  drawPixelRect(ctx, 150, 46, 54, 24, '#1f1930');
  drawPixelRect(ctx, 154, 50, 20, 14, '#e8384f');
  drawPixelRect(ctx, 172, 52, 14, 14, '#f2b632');
  drawPixelRect(ctx, 184, 48, 16, 16, '#3cc4b8');
  drawPixelRect(ctx, 0, 10, W, 4, '#3a3056');
  for (let lx = 14; lx < W; lx += 16) {
    const lit = (lx / 16 + beat) % 2 === 0;
    drawPixelRect(ctx, lx, 14, 3, 3, lit ? '#f2b632' : '#f6ecd8');
  }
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
  drawPixelRect(ctx, 0, 0, W, 94, '#171226');
  for (let i = 0; i < 6; i++) {
    drawPixelRect(ctx, 0, i * 4, W, 2, i % 2 === 0 ? '#2c2442' : '#221b35');
  }
  drawPixelRect(ctx, 24, 0, 3, 92, '#3a3056');
  drawPixelRect(ctx, 213, 0, 3, 92, '#3a3056');
  for (const sx of [38, 154]) {
    drawPixelRect(ctx, sx, 22, 48, 32, '#14101f');
    drawPixelRect(ctx, sx + 2, 24, 44, 28, '#1f1930');
    for (let bar = 0; bar < 7; bar++) {
      const hVal = 6 + ((bar * 5 + beat * 7) % 18);
      const col = bar % 3 === 0 ? '#f2b632' : bar % 2 === 0 ? '#3cc4b8' : '#e8384f';
      drawPixelRect(ctx, sx + 5 + bar * 6, 49 - hVal, 4, hVal, col);
    }
  }
  drawSpotCone(ctx, 64, 6, 72, 98, 28, 'rgba(60, 196, 184, 0.16)');
  drawSpotCone(ctx, 176, 6, 168, 98, 28, 'rgba(232, 56, 79, 0.16)');
  if (Math.abs(hype) > 35) {
    drawSpotCone(ctx, 120, 4, 120, 98, 42, 'rgba(242, 182, 50, 0.16)');
  }
}

function renderDome(ctx: CanvasRenderingContext2D, beat: number, hype: number): void {
  drawPixelRect(ctx, 0, 0, W, 94, '#14101f');
  for (let r = 0; r < 5; r++) {
    drawPixelRect(ctx, 20 + r * 12, r * 5, W - (40 + r * 24), 2, '#2c2442');
  }
  drawPixelRect(ctx, 0, 38, W, 38, '#1b152b');
  for (let row = 42; row < 74; row += 6) {
    drawPixelRect(ctx, 0, row, W, 2, '#2c2442');
    for (let cx = 6; cx < W - 6; cx += 5) {
      const lit = (cx + row + beat) % 7 === 0;
      drawPixelRect(ctx, cx, row - 2, 2, 2, lit ? '#f2b632' : '#4a3f6b');
    }
  }
  const sweep = (beat % 4) - 1.5;
  drawSpotCone(ctx, 48, 8, 82 + sweep * 14, 98, 26, 'rgba(60, 196, 184, 0.16)');
  drawSpotCone(ctx, 192, 8, 158 - sweep * 14, 98, 26, 'rgba(232, 56, 79, 0.16)');
  if (Math.abs(hype) > 25) {
    drawSpotCone(ctx, 120, 6, 120, 98, 36, 'rgba(242, 182, 50, 0.14)');
  }
}

function renderArena(ctx: CanvasRenderingContext2D, beat: number, hype: number): void {
  drawPixelRect(ctx, 0, 0, W, 94, '#120d1c');
  for (let rx = 10; rx < W; rx += 22) {
    drawPixelRect(ctx, rx, 0, 2, 28, '#2c2442');
  }
  drawPixelRect(ctx, 0, 26, W, 3, '#3a3056');
  for (const bx of [30, 64, 172, 206]) {
    drawPixelRect(ctx, bx, 12, 10, 18, '#b9831a');
    drawPixelRect(ctx, bx + 2, 14, 6, 12, '#f2b632');
  }
  drawPixelRect(ctx, 96, 8, 48, 24, '#14101f');
  drawPixelRect(ctx, 98, 10, 44, 20, '#241d38');
  drawPixelRect(ctx, 102, 14, 36, 12, beat % 2 === 0 ? '#f2b632' : '#3cc4b8');
  drawPixelRect(ctx, 106, 17, 28, 6, '#14101f');
  drawPixelRect(ctx, 0, 34, W, 48, '#1a1428');
  for (let row = 38; row < 80; row += 5) {
    drawPixelRect(ctx, 0, row, W, 1, '#2a2240');
    for (let cx = 4; cx < W - 4; cx += 4) {
      const flash = (cx * 3 + row + beat * 5) % 19 === 0;
      drawPixelRect(ctx, cx, row - 2, 2, 2, flash ? '#fff6e8' : '#3a3056');
    }
  }
  const swing = (beat % 4) - 1.5;
  drawSpotCone(ctx, 32, 12, 92 + swing * 12, 100, 30, 'rgba(60, 196, 184, 0.17)');
  drawSpotCone(ctx, 208, 12, 148 - swing * 12, 100, 30, 'rgba(232, 56, 79, 0.17)');
  drawSpotCone(ctx, 120, 32, 120, 100, 48, 'rgba(242, 182, 50, 0.15)');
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

function drawSpectator(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  seed: number,
  isFront: boolean,
  bob: number,
  raiseLeft: boolean,
  raiseRight: boolean,
  holdingPhone: boolean,
  rimColor: string | null,
): void {
  const skin = SKIN_TONES[seed % SKIN_TONES.length]!;
  const shirt = SHIRT_COLORS[(seed * 3 + 1) % SHIRT_COLORS.length]!;
  const hair = HAIR_COLORS[(seed * 5) % HAIR_COLORS.length]!;
  const headwear = seed % 5; // 0: cap, 1: beanie, 2: backwards cap, 3-4: hair
  const cap = CAP_COLORS[(seed * 7 + 2) % CAP_COLORS.length]!;
  const y = baseY - bob;

  // Outline width 1px warm chocolate ink
  const ink = '#20150f';
  const headW = isFront ? 5 : 4;
  const headH = isFront ? 4 : 3;
  const bodyW = isFront ? 7 : 6;
  const bodyH = Math.max(4, RAIL_Y - (y + headH + 1) + 2);
  const bx = Math.round(x - bodyW / 2);
  const hx = Math.round(x - headW / 2);

  // Raised cheering arms behind/beside head
  if (raiseLeft) {
    drawPixelRect(ctx, bx - 2, y - 2, 2, 7, ink);
    drawPixelRect(ctx, bx - 1, y - 1, 1, 2, skin);
    drawPixelRect(ctx, bx - 1, y + 1, 1, 3, shirt);
  }
  if (raiseRight) {
    drawPixelRect(ctx, bx + bodyW, y - 2, 2, 7, ink);
    drawPixelRect(ctx, bx + bodyW, y - 1, 1, 2, skin);
    drawPixelRect(ctx, bx + bodyW, y + 1, 1, 3, shirt);
    if (holdingPhone) {
      drawPixelRect(ctx, bx + bodyW - 1, y - 4, 3, 2, '#fff9db');
      drawPixelRect(ctx, bx + bodyW, y - 5, 1, 1, '#ffe07d');
    }
  } else if (holdingPhone) {
    drawPixelRect(ctx, hx + headW + 1, y - 2, 2, 3, '#fff9db');
    drawPixelRect(ctx, hx + headW + 1, y - 3, 2, 1, 'rgba(255, 240, 175, 0.55)');
  }

  // Torso (clipped cleanly at RAIL_Y by rail pass)
  drawPixelRect(ctx, bx - 1, y + headH + 1, bodyW + 2, bodyH, ink);
  drawPixelRect(ctx, bx, y + headH + 2, bodyW, Math.max(1, bodyH - 1), shirt);
  // Subtle shoulder highlight pixel
  drawPixelRect(ctx, bx + 1, y + headH + 2, Math.max(1, bodyW - 3), 1, 'rgba(255,250,235,0.22)');

  // Head silhouette & face
  drawPixelRect(ctx, hx - 1, y, headW + 2, headH + 1, ink);
  drawPixelRect(ctx, hx, y - 1, headW, 1, rimColor ?? ink);
  drawPixelRect(ctx, hx, y, headW, headH + 1, skin);

  // Hair / cap / beanie
  if (headwear === 0 || headwear === 2) {
    drawPixelRect(ctx, hx, y, headW, 2, cap);
    const brimX = headwear === 0 ? hx + headW - 2 : hx - 1;
    drawPixelRect(ctx, brimX, y + 1, 3, 1, cap);
  } else if (headwear === 1) {
    drawPixelRect(ctx, hx, y - 1, headW, 2, cap);
    drawPixelRect(ctx, hx, y + 1, headW, 1, ink);
  } else {
    drawPixelRect(ctx, hx, y, headW, 1, hair);
    if (seed % 2 === 0) {
      drawPixelRect(ctx, hx, y + 1, 1, 1, hair);
      drawPixelRect(ctx, hx + headW - 1, y + 1, 1, 1, hair);
    }
  }

  // Tiny expressive dot eyes on front row (looking toward center stage)
  if (isFront) {
    drawPixelRect(ctx, hx + 1, y + 2, 1, 1, ink);
    drawPixelRect(ctx, hx + headW - 2, y + 2, 1, 1, ink);
  }
}

function renderCrowdAndStage(
  ctx: CanvasRenderingContext2D,
  vw: number,
  beat: number,
  hype: number,
  backdrop: VenueDef['backdrop'],
  hasArt: boolean,
  aspect: number,
): void {
  const clampedHype = Math.max(-100, Math.min(100, hype));
  const hypeEnergy = Math.abs(clampedHype) / 100;
  const palette = FLOOR_TONES[backdrop];
  const centerX = vw / 2;

  // Clip crowd strictly behind the stage barrier rail so heads/torsos never leak onto the stage floor
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, Math.ceil(vw), RAIL_Y + 1);
  ctx.clip();

  // Back row of colorful pixel spectators (y ~ 70..84)
  let backIdx = 0;
  for (let x = 3; x < vw + 4; x += 8) {
    const seed = 17 + backIdx * 31 + (backdrop.charCodeAt(0) * 7);
    const isLeft = x < centerX;
    const sideLean = isLeft ? Math.max(0, clampedHype) / 100 : Math.max(0, -clampedHype) / 100;
    const phase = (beat + backIdx) % 4;
    const bob = phase === 0 ? 1 + (sideLean > 0.35 ? 1 : 0) : phase === 2 && hypeEnergy > 0.5 ? 1 : 0;
    const raiseRight = hypeEnergy > 0.3 && (backIdx + beat) % 3 === 0;
    const raiseLeft = hypeEnergy > 0.55 && (backIdx + beat) % 4 === 1;
    const phone = hypeEnergy > 0.25 && (seed + Math.floor(beat / 2)) % 9 === 0;
    drawSpectator(ctx, x, 73 + (backIdx % 2), seed, false, bob, raiseLeft, raiseRight, phone, null);
    backIdx++;
  }

  // Slight smooth venue atmospheric veil between back & front row (no hard horizontal seam)
  const midVeil = ctx.createLinearGradient(0, 62, 0, RAIL_Y);
  midVeil.addColorStop(0, 'rgba(20, 12, 10, 0)');
  midVeil.addColorStop(0.55, palette.tint);
  midVeil.addColorStop(1, palette.tint);
  ctx.fillStyle = midVeil;
  ctx.fillRect(0, 62, vw + 2, RAIL_Y - 61);

  // Front row of crisp Kairosoft spectators standing right behind the barrier (y ~ 75..85)
  let frontIdx = 0;
  for (let x = 5; x < vw + 5; x += 10) {
    const seed = 53 + frontIdx * 43 + (backdrop.charCodeAt(1) * 11);
    const isLeft = x < centerX;
    const sideBoost = isLeft ? Math.max(0, clampedHype) / 100 : Math.max(0, -clampedHype) / 100;
    const bob =
      hypeEnergy > 0.2 && (beat + frontIdx) % 2 === 0
        ? Math.min(3, Math.round(1 + sideBoost * 2))
        : (beat + frontIdx) % 4 === 0
          ? 1
          : 0;
    const cheerBoth = hypeEnergy > 0.45 && (frontIdx + beat) % 3 === 0;
    const cheerOne = hypeEnergy > 0.18 && (frontIdx * 2 + beat) % 4 === 0;
    const phone = hypeEnergy > 0.38 && (seed + beat) % 11 === 0;
    const rim =
      clampedHype > 18 && isLeft
        ? '#3cc4b8'
        : clampedHype < -18 && !isLeft
          ? '#ff6b7a'
          : null;
    drawSpectator(
      ctx,
      x,
      77 + (frontIdx % 2),
      seed,
      true,
      bob,
      cheerBoth,
      cheerBoth || cheerOne,
      phone,
      rim,
    );
    frontIdx++;
  }

  // Subtle smooth night-lighting tint over crowd so foreground MCs pop crisply
  const topVeil = ctx.createLinearGradient(0, 64, 0, RAIL_Y);
  topVeil.addColorStop(0, 'rgba(20, 12, 10, 0)');
  topVeil.addColorStop(0.6, 'rgba(20, 12, 10, 0.20)');
  topVeil.addColorStop(1, 'rgba(20, 12, 10, 0.28)');
  ctx.fillStyle = topVeil;
  ctx.fillRect(0, 64, vw + 2, RAIL_Y - 63);
  ctx.restore();

  // Low stage barrier rail (y = 83..86)
  drawPixelRect(ctx, 0, RAIL_Y - 1, vw + 2, 1, palette.rim);
  drawPixelRect(ctx, 0, RAIL_Y - 1, vw + 2, 1, 'rgba(42, 29, 21, 0.38)');
  drawPixelRect(ctx, 0, RAIL_Y, vw + 2, 2, '#2a1d15');
  for (let px = 6; px < vw; px += 20) {
    drawPixelRect(ctx, px, RAIL_Y - 2, 2, 4, '#2a1d15');
    drawPixelRect(ctx, px, RAIL_Y - 2, 1, 2, '#b89462');
  }

  // Stage floor apron (y = 86..120) — preserves illustrated venue floors on 2:1 / portrait,
  // and blends in a venue-matched perspective glaze on ultra-wide crops so feet stay grounded.
  const floorH = H - STAGE_TOP_Y;
  if (!hasArt) {
    const grad = ctx.createLinearGradient(0, STAGE_TOP_Y, 0, H);
    grad.addColorStop(0, palette.top);
    grad.addColorStop(1, palette.bottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, STAGE_TOP_Y, vw + 2, floorH);
  } else {
    const wideBlend = Math.max(0, Math.min(1, (aspect - 2.15) / 1.6));
    const topAlpha = 0.14 + wideBlend * 0.56;
    const botAlpha = 0.28 + wideBlend * 0.54;
    ctx.save();
    ctx.globalAlpha = topAlpha;
    drawPixelRect(ctx, 0, STAGE_TOP_Y, vw + 2, floorH, palette.top);
    ctx.restore();

    const shade = ctx.createLinearGradient(0, STAGE_TOP_Y, 0, H);
    shade.addColorStop(0, 'rgba(18, 10, 8, 0.44)');
    shade.addColorStop(0.14, 'rgba(18, 10, 8, 0.10)');
    shade.addColorStop(1, `rgba(18, 10, 8, ${botAlpha.toFixed(2)})`);
    ctx.fillStyle = shade;
    ctx.fillRect(0, STAGE_TOP_Y, vw + 2, floorH);
  }

  // Subtle perspective court/plank lines converging above stage center
  ctx.save();
  ctx.globalAlpha = hasArt ? 0.16 : 0.28;
  ctx.strokeStyle = palette.line;
  ctx.lineWidth = 1;
  const vanishY = 46;
  const step = 28;
  const count = Math.ceil(vw / step) + 2;
  for (let i = -count; i <= count; i++) {
    const bx = centerX + i * step;
    const tx = centerX + (bx - centerX) * ((STAGE_TOP_Y - vanishY) / (H - vanishY));
    ctx.beginPath();
    ctx.moveTo(Math.round(tx) + 0.5, STAGE_TOP_Y);
    ctx.lineTo(Math.round(bx) + 0.5, H);
    ctx.stroke();
  }
  ctx.restore();

  // Crisp stage horizon edge highlight & depth seam
  drawPixelRect(ctx, 0, STAGE_TOP_Y, vw + 2, 1, 'rgba(255, 232, 178, 0.42)');
  drawPixelRect(ctx, 0, STAGE_TOP_Y + 9, vw + 2, 1, 'rgba(255, 232, 178, 0.10)');

  // Thin glowing Side A teal / Side B crimson corner chalk marks along the MC baseline (y ~ 103)
  const markW = Math.max(28, Math.min(62, Math.round(vw * 0.22)));
  const insetX = Math.max(10, Math.round(vw * (aspect > 2.1 ? 0.14 : 0.06)));
  const leftGlow = clampedHype > 15 ? 0.34 : 0.16;
  const rightGlow = clampedHype < -15 ? 0.34 : 0.16;

  // Side A (Teal)
  drawPixelRect(ctx, insetX - 2, FOOT_LINE_Y - 1, markW + 4, 4, `rgba(48, 208, 192, ${leftGlow})`);
  drawPixelRect(ctx, insetX, FOOT_LINE_Y, markW, 1, '#4ce0d2');
  drawPixelRect(ctx, insetX, FOOT_LINE_Y - 2, 1, 3, '#4ce0d2');
  drawPixelRect(ctx, insetX + markW - 1, FOOT_LINE_Y - 2, 1, 3, '#4ce0d2');

  // Side B (Crimson)
  const rightX = Math.round(vw - insetX - markW);
  drawPixelRect(ctx, rightX - 2, FOOT_LINE_Y - 1, markW + 4, 4, `rgba(240, 72, 92, ${rightGlow})`);
  drawPixelRect(ctx, rightX, FOOT_LINE_Y, markW, 1, '#ff5c70');
  drawPixelRect(ctx, rightX, FOOT_LINE_Y - 2, 1, 3, '#ff5c70');
  drawPixelRect(ctx, rightX + markW - 1, FOOT_LINE_Y - 2, 1, 3, '#ff5c70');

  // Center Host gold spot mark
  drawPixelRect(ctx, Math.round(centerX - 10), FOOT_LINE_Y - 1, 20, 3, 'rgba(255, 198, 64, 0.22)');
  drawPixelRect(ctx, Math.round(centerX - 7), FOOT_LINE_Y, 14, 1, '#ffcf56');

  // Subtle very-low foreground audience silhouette heads peeking along y = 114..120
  let fgIdx = 0;
  for (let x = 2; x < vw + 8; x += 14) {
    // Keep the very center slightly lower so the docked hype strip & host chalk stay clean
    const distFromCenter = Math.abs(x - centerX) / Math.max(1, centerX);
    const lift = distFromCenter > 0.45 ? 1 : 0;
    const bounce = hypeEnergy > 0.35 && (beat + fgIdx) % 3 === 0 ? 1 : 0;
    const hy = 115 - lift - bounce + (fgIdx % 2);
    const hw = 7 + (fgIdx % 3);
    drawPixelRect(ctx, x, hy, hw, 12, 'rgba(22, 13, 10, 0.62)');
    drawPixelRect(ctx, x + 1, hy - 1, hw - 2, 1, 'rgba(22, 13, 10, 0.56)');
    fgIdx++;
  }
}

/**
 * Pixel-art FlipTop venue backdrop renderer supporting all 6 venue tiers
 * (`court`, `bar`, `club`, `tent`, `dome`, `arena`) with reactive crowd & beat lighting.
 */
export function VenueBackdrop({
  backdrop,
  hype = 0,
  beatPhase = 0,
  className,
  reducedMotion = false,
  paused = false,
  impact,
}: VenueBackdropProps & { reducedMotion?: boolean; paused?: boolean; impact?: string }) {
  const art = useRoomImage(venueArt(backdrop), import.meta.env.BASE_URL + 'assets/art/barangay-night.webp');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const motion = useMotionAllowed() && !reducedMotion;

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
    if (!motion || paused) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setCrowdFrame((f) => (f + 1) % 240);
    }, 420 - Math.abs(hype) * 2);
    return () => clearInterval(timer);
  }, [hype, motion, paused]);
  useEffect(() => {
    if (!impact || !motion) {
      setBurst(0);
      return;
    }
    setBurst(1);
    const timers = [2, 3, 0].map((value, i) => window.setTimeout(() => setBurst(value), 70 * (i + 1)));
    return () => {
      timers.forEach(clearTimeout);
    };
  }, [impact, motion]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.imageSmoothingEnabled = false;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const beat = motion ? Math.floor(beatPhase) : 0;
    const safeAspect = canvas.height > 0 ? canvas.width / canvas.height : aspect;

    if (art) {
      const scale = Math.max(canvas.width / art.width, canvas.height / art.height);
      const drawW = art.width * scale;
      const drawH = art.height * scale;
      ctx.drawImage(art, (canvas.width - drawW) / 2, (canvas.height - drawH) * 0.24, drawW, drawH);
    } else {
      ctx.save();
      ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
      switch (backdrop) {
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
      ctx.restore();
    }

    // Uniform 1:1 square-pixel transform (H = 120) so crowd, lights & sparks never stretch on wide screens
    const pxScale = canvas.height / H;
    const vw = canvas.width / pxScale;
    ctx.setTransform(pxScale, 0, 0, pxScale, 0, 0);

    if (art) {
      const swing = Math.sin((beat * Math.PI) / 4) * 10;
      drawSpotCone(ctx, vw * 0.16, 0, vw * 0.24 + swing, FOOT_LINE_Y + 2, Math.max(22, vw * 0.11), 'rgba(255, 208, 108, 0.13)');
      drawSpotCone(ctx, vw * 0.84, 0, vw * 0.76 - swing, FOOT_LINE_Y + 2, Math.max(22, vw * 0.11), 'rgba(255, 237, 184, 0.12)');
      if (Math.abs(hype) > 22) {
        const isA = hype > 0;
        drawSpotCone(
          ctx,
          vw * (isA ? 0.22 : 0.78),
          0,
          vw * (isA ? 0.22 : 0.78),
          FOOT_LINE_Y + 3,
          Math.max(24, vw * 0.13),
          isA ? 'rgba(60, 196, 184, 0.14)' : 'rgba(232, 68, 88, 0.14)',
        );
      }
    }

    renderCrowdAndStage(ctx, vw, crowdFrame, hype, backdrop, Boolean(art), safeAspect);

    if (burst) {
      if (burst === 1) drawPixelRect(ctx, 0, 0, vw + 2, H, 'rgba(255, 233, 164, 0.15)');
      const sparks = Math.max(16, Math.round(vw / 12));
      for (let i = 0; i < sparks; i++) {
        const x = (i * 37 + burst * (i % 7) * 2) % Math.max(1, Math.floor(vw));
        const y = 18 + ((i * 29) % 62) - burst * 2;
        drawPixelRect(ctx, x, y, i % 3 === 0 ? 3 : 1, 1, '#ffdf91');
      }
    }
  }, [backdrop, hype, beatPhase, art, motion, crowdFrame, burst, aspect]);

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

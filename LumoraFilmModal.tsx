import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Pause, Play, RotateCcw, X } from 'lucide-react';

const DURATION_SEC = 40;

const CHAPTERS = [
  { label: 'Aperture', time: 0 },
  { label: 'DOM Scan', time: 7.5 },
  { label: '3D Stack', time: 16.5 },
  { label: 'Viewports', time: 25.5 },
  { label: 'Score', time: 33.2 },
] as const;

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutExpo(t: number): number {
  const c = clamp01(t);
  return c === 1 ? 1 : 1 - Math.pow(2, -10 * c);
}

function easeInOutCubic(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function phase(timeSec: number, startSec: number, endSec: number): number {
  return clamp01((timeSec - startSec) / (endSec - startSec));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function formatClock(sec: number): string {
  const clamped = Math.max(0, Math.min(DURATION_SEC, Math.floor(sec)));
  const s = String(clamped).padStart(2, '0'); // taste-skill-ignore: media timecode clock
  return `0:${s}`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function project3D(
  x: number,
  y: number,
  z: number,
  rotX: number,
  rotY: number,
  fov = 1150
): { sx: number; sy: number; scale: number } {
  const cosY = Math.cos(rotY);
  const sinY = Math.sin(rotY);
  const x1 = x * cosY - z * sinY;
  const z1 = x * sinY + z * cosY;

  const cosX = Math.cos(rotX);
  const sinX = Math.sin(rotX);
  const y2 = y * cosX - z1 * sinX;
  const z2 = y * sinX + z1 * cosX;

  const scale = fov / (fov + z2 + 260);
  return { sx: x1 * scale, sy: y2 * scale, scale };
}

function renderScene(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  t: number,
  alphaWeight: number
) {
  const cx = W / 2;
  const cy = H / 2;
  // Restrained, steady centered camera drift
  const camX = Math.sin(t * 0.25) * 4;
  const camY = Math.cos(t * 0.2) * 2.5;

  ctx.save();
  ctx.globalAlpha = alphaWeight;
  ctx.translate(cx + camX, cy + camY);

  // Subtle spatial dot matrix behind all acts
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  const step = 64;
  for (let gx = -768; gx <= 768; gx += step) {
    for (let gy = -448; gy <= 448; gy += step) {
      const dist = Math.hypot(gx, gy) / 860;
      if (dist < 1) {
        ctx.fillRect(gx - 1, gy - 1, 2, 2);
      }
    }
  }

  // Calibration crosshair ticks (always subtle, centered)
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-840, 0);
  ctx.lineTo(-800, 0);
  ctx.moveTo(800, 0);
  ctx.lineTo(840, 0);
  ctx.moveTo(0, -455);
  ctx.lineTo(0, -425);
  ctx.moveTo(0, 425);
  ctx.lineTo(0, 455);
  ctx.stroke();

  // =========================================================
  // ACT 1 (0s - 7.8s): Optical Aperture & LUMORA Brand Lock
  // =========================================================
  if (t < 8.2) {
    const enter = easeOutExpo(phase(t, 0.05, 1.8));
    const exit = 1 - easeInOutCubic(phase(t, 6.7, 7.9));
    const actAlpha = alphaWeight * enter * exit;
    ctx.globalAlpha = actAlpha;

    // Rotating precision calibration rings
    const outerR = lerp(340, 238, enter);
    ctx.save();
    ctx.rotate(t * 0.14);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 14]);
    ctx.beginPath();
    ctx.arc(0, -18, outerR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    ctx.save();
    ctx.rotate(-t * 0.2);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 195, -18 + Math.sin(a) * 195);
      ctx.lineTo(Math.cos(a) * 212, -18 + Math.sin(a) * 212);
      ctx.stroke();
    }
    ctx.restore();

    // Central LUMORA aperture square expanding cleanly
    const sqSize = lerp(24, 92, easeOutExpo(phase(t, 0.3, 1.6)));
    ctx.strokeStyle = '#FAFAFA';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-sqSize / 2, -148 - sqSize / 2, sqSize, sqSize);
    ctx.fillStyle = '#FACC15';
    const innerDot = sqSize * 0.28;
    ctx.fillRect(-innerDot / 2, -148 - innerDot / 2, innerDot, innerDot);

    // Kinetic slit reveal for LUMORA title
    const wordSlide = (1 - easeOutExpo(phase(t, 0.6, 2.2))) * 28;
    ctx.fillStyle = '#FAFAFA';
    ctx.textAlign = 'center';
    ctx.font = '700 104px Archivo, system-ui, sans-serif';
    ctx.fillText('LUMORA', 0, 26 + wordSlide);

    const subAlpha = easeOutExpo(phase(t, 1.5, 3.0));
    ctx.globalAlpha = actAlpha * subAlpha;
    ctx.fillStyle = '#A1A1AA';
    ctx.font = '500 28px "DM Sans", system-ui, sans-serif';
    ctx.fillText('See clearly. Build access.', 0, 84);

    // Horizontal laser lock line
    const lineW = easeInOutCubic(phase(t, 1.8, 3.6)) * 420;
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(-lineW / 2, 118, lineW, 3);

    ctx.fillStyle = '#71717A';
    ctx.font = '500 18px "DM Sans", system-ui, sans-serif';
    ctx.fillText('HEADLESS CHROMIUM ACCESSIBILITY ENGINE', 0, 162);
  }

  // =========================================================
  // ACT 2 (7.4s - 17.0s): Live DOM Wireframe & Contrast Sweep
  // =========================================================
  if (t >= 7.2 && t < 17.2) {
    const enter = easeOutExpo(phase(t, 7.4, 8.9));
    const exit = 1 - easeInOutCubic(phase(t, 15.8, 16.9));
    const actAlpha = alphaWeight * enter * exit;
    ctx.globalAlpha = actAlpha;

    ctx.fillStyle = '#FACC15';
    ctx.textAlign = 'center';
    ctx.font = '600 18px "DM Sans", system-ui, sans-serif';
    ctx.fillText('ACT I · LIVE DOM & CONTRAST TELEMETRY', 0, -356);

    const frameW = 1140;
    const frameH = 590;
    const fx = -frameW / 2;
    const fy = -frameH / 2 + 24;

    // Browser shell
    ctx.fillStyle = '#111114';
    drawRoundedRect(ctx, fx, fy, frameW, frameH, 12);
    ctx.fill();
    ctx.strokeStyle = '#27272A';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Browser top chrome bar
    ctx.fillStyle = '#18181B';
    drawRoundedRect(ctx, fx + 1, fy + 1, frameW - 2, 46, 11);
    ctx.fill();
    ctx.fillStyle = '#52525B';
    ctx.beginPath();
    ctx.arc(fx + 28, fy + 24, 5, 0, Math.PI * 2);
    ctx.arc(fx + 48, fy + 24, 5, 0, Math.PI * 2);
    ctx.arc(fx + 68, fy + 24, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#09090B';
    drawRoundedRect(ctx, -220, fy + 10, 440, 28, 6);
    ctx.fill();
    ctx.fillStyle = '#A1A1AA';
    ctx.font = '500 15px "DM Sans", system-ui, sans-serif';
    ctx.fillText('https://app.lumora.live/checkout', 0, fy + 29);

    // Optical scan beam Y across browser content
    const sweep = easeInOutCubic(phase(t, 8.8, 15.2));
    const beamY = fy + 64 + sweep * (frameH - 86);

    // Left panel inside browser: Wireframe UI blocks
    const blocks = [
      { x: fx + 48, y: fy + 84, w: 620, h: 64, label: 'header nav.primary', before: '3.10:1', after: '14.8:1 PASS' },
      { x: fx + 48, y: fy + 174, w: 620, h: 170, label: 'section.hero-cta', before: '2.74:1', after: '18.2:1 PASS' },
      { x: fx + 48, y: fy + 370, w: 298, h: 170, label: 'form input#email', before: 'Unlabeled', after: 'ARIA Bound' },
      { x: fx + 370, y: fy + 370, w: 298, h: 170, label: 'footer .legal-text', before: '3.85:1', after: '7.40:1 PASS' },
    ];

    for (const b of blocks) {
      const centerB = b.y + b.h / 2;
      const scanned = beamY >= centerB;
      const scanningNow = Math.abs(beamY - centerB) < 42;

      ctx.fillStyle = scanned ? 'rgba(250, 204, 21, 0.06)' : 'rgba(255, 255, 255, 0.025)';
      drawRoundedRect(ctx, b.x, b.y, b.w, b.h, 8);
      ctx.fill();

      ctx.strokeStyle = scanningNow ? '#FACC15' : scanned ? 'rgba(250, 204, 21, 0.45)' : '#27272A';
      ctx.lineWidth = scanningNow ? 2.5 : 1.5;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#FAFAFA';
      ctx.font = '600 18px "DM Sans", system-ui, sans-serif';
      ctx.fillText(b.label, b.x + 20, b.y + 38);

      ctx.textAlign = 'right';
      ctx.fillStyle = scanned ? '#FACC15' : '#F87171';
      ctx.font = '600 17px "DM Sans", system-ui, sans-serif';
      ctx.fillText(scanned ? b.after : b.before, b.x + b.w - 20, b.y + 38);
      ctx.textAlign = 'left';
    }

    // Right panel inside browser: Live contrast spectrum waveform & readouts
    const rx = fx + 706;
    const ry = fy + 84;
    const rw = 386;
    const rh = 456;
    ctx.fillStyle = '#09090B';
    drawRoundedRect(ctx, rx, ry, rw, rh, 8);
    ctx.fill();
    ctx.strokeStyle = '#27272A';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#A1A1AA';
    ctx.font = '600 15px "DM Sans", system-ui, sans-serif';
    ctx.fillText('COMPUTED LUMINANCE', rx + 24, ry + 36);

    const resolvedCount = blocks.filter((b) => beamY >= b.y + b.h / 2).length;
    ctx.fillStyle = '#FAFAFA';
    ctx.font = '700 44px Archivo, system-ui, sans-serif';
    ctx.fillText(`${resolvedCount} / 4`, rx + 24, ry + 92);

    ctx.fillStyle = '#FACC15';
    ctx.font = '500 16px "DM Sans", system-ui, sans-serif';
    ctx.fillText('Nodes verified at WCAG AA+', rx + 24, ry + 122);

    // Animated horizontal bar telemetry
    for (let i = 0; i < 7; i++) {
      const by = ry + 162 + i * 38;
      const wave = 0.35 + 0.65 * Math.abs(Math.sin(t * 2.1 + i * 0.7));
      const lit = i < Math.round(sweep * 7);
      ctx.fillStyle = '#18181B';
      ctx.fillRect(rx + 24, by, rw - 48, 14);
      ctx.fillStyle = lit ? '#FACC15' : '#52525B';
      ctx.fillRect(rx + 24, by, (rw - 48) * wave, 14);
    }

    // Moving horizontal optical scan beam
    const grad = ctx.createLinearGradient(0, beamY - 48, 0, beamY);
    grad.addColorStop(0, 'rgba(250, 204, 21, 0)');
    grad.addColorStop(1, 'rgba(250, 204, 21, 0.28)');
    ctx.fillStyle = grad;
    ctx.fillRect(fx + 2, beamY - 48, frameW - 4, 48);

    ctx.fillStyle = '#FACC15';
    ctx.fillRect(fx + 1, beamY, frameW - 2, 3);
  }

  // =========================================================
  // ACT 3 (16.4s - 25.8s): 3D Perspective Layer Separation & Tab Order
  // =========================================================
  if (t >= 16.2 && t < 26.0) {
    const enter = easeOutExpo(phase(t, 16.4, 18.0));
    const exit = 1 - easeInOutCubic(phase(t, 24.6, 25.8));
    const actAlpha = alphaWeight * enter * exit;
    ctx.globalAlpha = actAlpha;

    ctx.fillStyle = '#FACC15';
    ctx.textAlign = 'center';
    ctx.font = '600 18px "DM Sans", system-ui, sans-serif';
    ctx.fillText('ACT II · 3D INSPECTION STACK & KEYBOARD FOCUS PATH', 0, -356);

    // Smooth restrained 3D orbit (very calm)
    const rotX = lerp(0.1, 0.44, enter) + Math.sin(t * 0.45) * 0.03;
    const rotY = -0.36 + Math.cos(t * 0.35) * 0.06;
    const spread = easeOutExpo(phase(t, 17.0, 20.0));

    const planes = [
      { z: -155 * spread, color: '#52525B', fill: 'rgba(24, 24, 27, 0.45)', title: 'DOM Tree · 418 nodes' },
      { z: 0, color: '#FACC15', fill: 'rgba(250, 204, 21, 0.08)', title: 'Contrast & Focus · 24 tab stops' },
      { z: 155 * spread, color: '#FAFAFA', fill: 'rgba(250, 250, 250, 0.05)', title: 'Viewport Bounds · 0px overflow' },
    ];

    const pw = 360;
    const ph = 220;

    for (const p of planes) {
      const c1 = project3D(-pw, -ph, p.z, rotX, rotY);
      const c2 = project3D(pw, -ph, p.z, rotX, rotY);
      const c3 = project3D(pw, ph, p.z, rotX, rotY);
      const c4 = project3D(-pw, ph, p.z, rotX, rotY);

      ctx.fillStyle = p.fill;
      ctx.beginPath();
      ctx.moveTo(c1.sx, c1.sy);
      ctx.lineTo(c2.sx, c2.sy);
      ctx.lineTo(c3.sx, c3.sy);
      ctx.lineTo(c4.sx, c4.sy);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.z === 0 ? 2.5 : 1.5;
      ctx.stroke();

      // Label pinned to top-left corner of each 3D plane
      ctx.textAlign = 'left';
      ctx.fillStyle = p.color;
      ctx.font = '600 16px "DM Sans", system-ui, sans-serif';
      ctx.fillText(p.title, c1.sx + 16, c1.sy + 28);
    }

    // Keyboard tab stops hopping smoothly across the middle 3D plane
    const tabPoints = [
      { x: -240, y: -110, label: '01 Skip' },
      { x: -85, y: -50, label: '02 Nav' },
      { x: 45, y: 20, label: '03 Input' },
      { x: 185, y: -30, label: '04 Filter' },
      { x: 255, y: 110, label: '05 Submit' },
    ];
    const projected = tabPoints.map((pt) => ({
      ...pt,
      ...project3D(pt.x, pt.y, 0, rotX, rotY),
    }));

    const travel = easeInOutCubic(phase(t, 18.2, 24.0)) * (projected.length - 1);

    // Draw full faint path + bright illuminated path up to `travel`
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    projected.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.sx, pt.sy);
      else ctx.lineTo(pt.sx, pt.sy);
    });
    ctx.stroke();

    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    for (let i = 0; i < projected.length; i++) {
      if (i === 0) {
        ctx.moveTo(projected[0].sx, projected[0].sy);
      } else if (i <= travel) {
        ctx.lineTo(projected[i].sx, projected[i].sy);
      } else {
        const segT = clamp01(travel - (i - 1));
        const px = lerp(projected[i - 1].sx, projected[i].sx, segT);
        const py = lerp(projected[i - 1].sy, projected[i].sy, segT);
        ctx.lineTo(px, py);
        break;
      }
    }
    ctx.stroke();

    // Active comet cursor
    const segIdx = Math.min(projected.length - 2, Math.floor(travel));
    const segFrac = travel - segIdx;
    const cursorX = lerp(projected[segIdx].sx, projected[segIdx + 1].sx, segFrac);
    const cursorY = lerp(projected[segIdx].sy, projected[segIdx + 1].sy, segFrac);

    ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
    ctx.beginPath();
    ctx.arc(cursorX, cursorY, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(cursorX, cursorY, 7, 0, Math.PI * 2);
    ctx.fill();

    projected.forEach((pt, idx) => {
      const lit = travel >= idx - 0.05;
      ctx.fillStyle = lit ? '#FACC15' : '#27272A';
      ctx.fillRect(pt.sx - 8, pt.sy - 8, 16, 16);
      ctx.fillStyle = lit ? '#FAFAFA' : '#71717A';
      ctx.textAlign = 'center';
      ctx.font = '600 15px "DM Sans", system-ui, sans-serif';
      ctx.fillText(pt.label, pt.sx, pt.sy + 28);
    });
  }

  // =========================================================
  // ACT 4 (25.2s - 32.9s): Viewport Morph (1440 -> 768 -> 390) & Patch Diff
  // =========================================================
  if (t >= 25.0 && t < 33.0) {
    const enter = easeOutExpo(phase(t, 25.2, 26.4));
    const exit = 1 - easeInOutCubic(phase(t, 31.8, 32.9));
    const actAlpha = alphaWeight * enter * exit;
    ctx.globalAlpha = actAlpha;

    ctx.fillStyle = '#FACC15';
    ctx.textAlign = 'center';
    ctx.font = '600 18px "DM Sans", system-ui, sans-serif';
    ctx.fillText('ACT III · MULTI-VIEWPORT LOCK & VERIFIED PATCHES', 0, -356);

    // Smooth morphing width from Desktop -> Tablet -> Mobile
    const p1 = easeInOutCubic(phase(t, 26.2, 28.4));
    const p2 = easeInOutCubic(phase(t, 28.9, 31.2));
    const morphW = p2 > 0 ? lerp(640, 320, p2) : lerp(1060, 640, p1);
    const morphH = p2 > 0 ? lerp(500, 540, p2) : lerp(470, 500, p1);
    const labelText = p2 > 0.5 ? '390 px Mobile · 0 px overflow' : p1 > 0.5 ? '768 px Tablet · 0 px overflow' : '1440 px Desktop · 0 px overflow';

    ctx.fillStyle = '#111114';
    drawRoundedRect(ctx, -morphW / 2, -morphH / 2 + 10, morphW, morphH, 14);
    ctx.fill();
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Inner layout cards adjusting cleanly inside morphing viewport
    const innerPad = 28;
    const innerW = morphW - innerPad * 2;
    ctx.fillStyle = '#18181B';
    drawRoundedRect(ctx, -innerW / 2, -morphH / 2 + 40, innerW, 56, 8);
    ctx.fill();

    ctx.fillStyle = '#FACC15';
    drawRoundedRect(ctx, -innerW / 2, -morphH / 2 + 116, innerW, 48, 8);
    ctx.fill();
    ctx.fillStyle = '#09090B';
    ctx.textAlign = 'center';
    ctx.font = '700 18px "DM Sans", system-ui, sans-serif';
    ctx.fillText(labelText, 0, -morphH / 2 + 146);

    // Diff block inside viewport
    const diffY = -morphH / 2 + 190;
    ctx.fillStyle = '#09090B';
    drawRoundedRect(ctx, -innerW / 2, diffY, innerW, morphH - 220, 8);
    ctx.fill();
    ctx.strokeStyle = '#27272A';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#F87171';
    ctx.font = '500 17px "DM Sans", system-ui, sans-serif';
    ctx.fillText('- color: #52525B;  (2.74:1 fail)', 0, diffY + 58);

    ctx.fillStyle = '#FACC15';
    ctx.font = '600 18px "DM Sans", system-ui, sans-serif';
    ctx.fillText('+ color: #FAFAFA;  (18.2:1 verified)', 0, diffY + 104);

    ctx.fillStyle = '#A1A1AA';
    ctx.font = '500 15px "DM Sans", system-ui, sans-serif';
    ctx.fillText('Export ready: JSON · Markdown · HTML', 0, diffY + 158);
  }

  // =========================================================
  // ACT 5 (33.0s - 40.0s): Score Convergence & Final End Card
  // =========================================================
  if (t >= 33.0) {
    const enter = easeOutExpo(phase(t, 33.0, 34.4));
    const actAlpha = alphaWeight * enter;
    ctx.globalAlpha = actAlpha;

    const scoreProg = easeOutExpo(phase(t, 33.2, 36.4));
    const scoreVal = Math.round(48 + scoreProg * 48);

    // Subtle converging orbital ticks
    ctx.save();
    ctx.translate(0, -68);
    ctx.rotate(t * 0.25);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.25)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const r1 = lerp(240, 148, enter);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.lineTo(Math.cos(a) * (r1 + 10), Math.sin(a) * (r1 + 10));
      ctx.stroke();
    }
    ctx.restore();

    // Main precision score ring
    ctx.strokeStyle = '#27272A';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(0, -68, 114, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, -68, 114, -Math.PI / 2, -Math.PI / 2 + (scoreVal / 100) * Math.PI * 2);
    ctx.stroke();
    ctx.lineCap = 'butt';

    ctx.fillStyle = '#FAFAFA';
    ctx.textAlign = 'center';
    ctx.font = '700 68px Archivo, system-ui, sans-serif';
    ctx.fillText(`${scoreVal}`, 0, -45);

    const titleReveal = easeOutExpo(phase(t, 35.0, 36.8));
    ctx.globalAlpha = actAlpha * titleReveal;

    ctx.fillStyle = '#FAFAFA';
    ctx.font = '700 64px Archivo, system-ui, sans-serif';
    ctx.fillText('Audit live sites.', 0, 142);

    ctx.fillStyle = '#A1A1AA';
    ctx.font = '500 24px "DM Sans", system-ui, sans-serif';
    ctx.fillText('LUMORA Accessibility Intelligence Platform', 0, 194);
  }

  ctx.restore();

  // Subtle bottom timeline hairline inside cinema frame
  ctx.save();
  ctx.globalAlpha = alphaWeight * 0.85;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.fillRect(0, H - 4, W, 4);
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(0, H - 4, (t / DURATION_SEC) * W, 4);
  ctx.restore();
}

export function LumoraFilmModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [playing, setPlaying] = useState(true);
  const [elapsedSec, setElapsedSec] = useState(0);

  const playStateRef = useRef({
    playing: true,
    elapsed: 0,
    lastFrameMs: 0,
  });

  useEffect(() => {
    if (!open) return;
    playStateRef.current.playing = true;
    playStateRef.current.elapsed = 0;
    playStateRef.current.lastFrameMs = performance.now();
    setPlaying(true);
    setElapsedSec(0);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === ' ') {
        e.preventDefault();
        playStateRef.current.playing = !playStateRef.current.playing;
        playStateRef.current.lastFrameMs = performance.now();
        setPlaying(playStateRef.current.playing);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const W = 1920;
    const H = 1080;
    canvas.width = W;
    canvas.height = H;

    const renderFrame = (now: number) => {
      rafId = requestAnimationFrame(renderFrame);
      const st = playStateRef.current;
      const dt = Math.min(0.05, Math.max(0, (now - st.lastFrameMs) / 1000));
      st.lastFrameMs = now;

      if (st.playing) {
        st.elapsed += dt;
        if (st.elapsed >= DURATION_SEC) {
          st.elapsed = DURATION_SEC;
          st.playing = false;
          setPlaying(false);
        }
        setElapsedSec(st.elapsed);
      }

      const t = st.elapsed;

      // Crisp black ground on every frame, then 4-subframe 180-degree shutter motion blur
      ctx.fillStyle = '#09090B';
      ctx.fillRect(0, 0, W, H);

      if (st.playing && dt > 0.0005) {
        const shutter = Math.min(0.022, dt * 1.15);
        const weights = [0.16, 0.22, 0.28, 0.34];
        for (let i = 0; i < 4; i++) {
          const sampleT = Math.max(0, t - shutter * ((3 - i) / 3));
          renderScene(ctx, W, H, sampleT, weights[i]);
        }
      } else {
        renderScene(ctx, W, H, t, 1);
      }
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [open]);

  const togglePlay = () => {
    const st = playStateRef.current;
    if (st.elapsed >= DURATION_SEC) {
      st.elapsed = 0;
    }
    st.playing = !st.playing;
    st.lastFrameMs = performance.now();
    setPlaying(st.playing);
  };

  const handleRestart = () => {
    const st = playStateRef.current;
    st.elapsed = 0;
    st.playing = true;
    st.lastFrameMs = performance.now();
    setElapsedSec(0);
    setPlaying(true);
  };

  const handleScrub = (val: number) => {
    const st = playStateRef.current;
    st.elapsed = val;
    setElapsedSec(val);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4 sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label="LUMORA 40-second overview film"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 12 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            data-ui="true"
            className="ui-panel w-full max-w-[1040px] bg-[#09090B] overflow-hidden"
          >
            <div className="px-4 py-3 bg-[#111114] flex flex-wrap items-center justify-between gap-3">
              <span className="text-[14px] font-medium text-[#FAFAFA]">
                LUMORA Overview Film · 40 s
              </span>

              <div className="hidden sm:flex items-center gap-1">
                {CHAPTERS.map((ch, idx) => {
                  const nextTime = CHAPTERS[idx + 1]?.time ?? DURATION_SEC + 1;
                  const active = elapsedSec >= ch.time && elapsedSec < nextTime;
                  return (
                    <button
                      key={ch.label}
                      type="button"
                      onClick={() => handleScrub(ch.time)}
                      className={`px-2.5 py-1 rounded text-[12px] font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#FACC15] text-[#09090B]'
                          : 'text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#18181B]'
                      }`}
                    >
                      {ch.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close film player"
                className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#27272A] text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#18181B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="aspect-video w-full bg-[#09090B] flex items-center justify-center">
              <canvas ref={canvasRef} className="w-full h-full block" />
            </div>

            <div className="px-4 py-3 bg-[#111114] flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={togglePlay}
                  aria-label={playing ? 'Pause film' : 'Play film'}
                  className="inline-flex h-9 w-9 items-center justify-center rounded bg-[#FACC15] text-[#09090B] hover:bg-[#EAB308]"
                >
                  {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={handleRestart}
                  aria-label="Restart film"
                  className="inline-flex h-9 w-9 items-center justify-center rounded border border-[#27272A] text-[#E4E4E7] hover:bg-[#18181B]"
                >
                  <RotateCcw className="h-4 w-4" />
                </motion.button>
              </div>

              <div className="flex-1 min-w-[180px]">
                <label htmlFor="lumora-film-scrub" className="sr-only">
                  Film timeline position
                </label>
                <input
                  id="lumora-film-scrub"
                  type="range"
                  min={0}
                  max={DURATION_SEC}
                  step={0.1}
                  value={elapsedSec}
                  onChange={(e) => handleScrub(Number(e.target.value))}
                  className="lumora-range"
                />
              </div>

              <span className="text-[13px] font-medium text-[#A1A1AA] tabular-nums">
                {formatClock(elapsedSec)} / 0:40
              </span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

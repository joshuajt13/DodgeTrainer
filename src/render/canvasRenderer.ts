/**
 * DodgeTrainer — full frame renderer (arena, markers, projectiles, targets, character, VFX, cursor).
 * Camera convention: `state.camera.x/y` is the world point shown at the viewport center.
 */
import type { EnemyProjectile, GameState, MouseSettings, MoveMarker, PlayerSkillshot, TrainingTarget, Vec2 } from '../types/game';
import { getCharacter } from '../types/game';
import { drawCharacter } from './characters';
import type { VfxSystem } from './vfx';

const TAU = Math.PI * 2;
const BLINK_RANGE_HINT = 240;

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  const pa = ctx.globalAlpha;
  ctx.globalAlpha = pa * alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = pa;
}

/* ----------------------------- Arena ------------------------------------- */

function drawArena(ctx: CanvasRenderingContext2D, s: GameState, vx0: number, vy0: number, vx1: number, vy1: number, t: number): void {
  const W = s.arenaWidth;
  const H = s.arenaHeight;
  ctx.fillStyle = '#070b16';
  ctx.fillRect(0, 0, W, H);
  const fl = ctx.createRadialGradient(W / 2, H / 2, 50, W / 2, H / 2, Math.max(W, H) * 0.6);
  fl.addColorStop(0, 'rgba(30,56,96,0.35)');
  fl.addColorStop(1, 'rgba(7,11,22,0)');
  ctx.fillStyle = fl;
  ctx.fillRect(0, 0, W, H);

  // grid (visible range only)
  const minor = 50;
  const x0 = Math.max(0, Math.floor(vx0 / minor) * minor);
  const x1 = Math.min(W, vx1);
  const y0 = Math.max(0, Math.floor(vy0 / minor) * minor);
  const y1 = Math.min(H, vy1);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(80,120,180,0.07)';
  ctx.beginPath();
  for (let x = x0; x <= x1; x += minor) if (x % (minor * 4) !== 0) { ctx.moveTo(x, y0); ctx.lineTo(x, y1); }
  for (let y = y0; y <= y1; y += minor) if (y % (minor * 4) !== 0) { ctx.moveTo(x0, y); ctx.lineTo(x1, y); }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(90,150,220,0.15)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let x = x0; x <= x1; x += minor) if (x % (minor * 4) === 0) { ctx.moveTo(x, y0); ctx.lineTo(x, y1); }
  for (let y = y0; y <= y1; y += minor) if (y % (minor * 4) === 0) { ctx.moveTo(x0, y); ctx.lineTo(x1, y); }
  ctx.stroke();

  // center medallion
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.strokeStyle = 'rgba(56,242,208,0.14)';
  ctx.lineWidth = 2;
  for (const r of [120, 170]) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.stroke();
  }
  ctx.rotate(t * 0.08);
  ctx.setLineDash([14, 10]);
  ctx.beginPath();
  ctx.arc(0, 0, 145, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const px = Math.cos(a) * 90;
    const py = Math.sin(a) * 90;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  // perimeter wall
  const pulse = 0.65 + 0.35 * Math.sin(t * 2);
  ctx.save();
  ctx.shadowColor = '#38c8f2';
  ctx.shadowBlur = 18;
  ctx.strokeStyle = `rgba(80,210,240,${0.55 + 0.25 * pulse})`;
  ctx.lineWidth = 4;
  ctx.strokeRect(0, 0, W, H);
  ctx.restore();
  ctx.strokeStyle = 'rgba(148,163,184,0.45)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(10, 10, W - 20, H - 20);

  // corner chevrons
  ctx.strokeStyle = 'rgba(250,204,21,0.7)';
  ctx.lineWidth = 3;
  const corners: [number, number, number, number][] = [[0, 0, 1, 1], [W, 0, -1, 1], [0, H, 1, -1], [W, H, -1, -1]];
  for (const [cx, cy, sx, sy] of corners) {
    for (let i = 0; i < 3; i++) {
      const o = 26 + i * 16;
      ctx.beginPath();
      ctx.moveTo(cx + sx * (o + 18), cy + sy * o);
      ctx.lineTo(cx + sx * o, cy + sy * o);
      ctx.lineTo(cx + sx * o, cy + sy * (o + 18));
      ctx.stroke();
    }
  }
}

/* ----------------------------- Markers ----------------------------------- */

function drawMarker(ctx: CanvasRenderingContext2D, m: MoveMarker): void {
  const f = Math.min(1, m.age / m.maxAge);
  const a = 1 - f;
  ctx.save();
  ctx.translate(m.pos.x, m.pos.y);
  ctx.globalAlpha = a;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (m.kind === 'move') {
    const r = 11 - 7.5 * f;
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 1.4;
    ctx.globalAlpha = a * 0.55;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 1.1;
    ctx.globalAlpha = a * 0.45;
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 2);
      ctx.beginPath();
      ctx.moveTo(0, -(r + 2));
      ctx.lineTo(0, -(r + 4.5));
      ctx.stroke();
      ctx.restore();
    }
    ctx.globalAlpha = a * 0.65;
    ctx.fillStyle = '#a7f3d0';
    ctx.beginPath();
    ctx.arc(0, 0, 1.8, 0, TAU);
    ctx.fill();
  } else if (m.kind === 'stop') {
    const r = 14 + 22 * Math.min(1, f * 2.5);
    ctx.strokeStyle = f < 0.25 ? '#ffffff' : '#ffd25e';
    ctx.lineWidth = 3.5 * a + 1;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const an = (i / 8) * TAU + Math.PI / 8;
      if (i === 0) ctx.moveTo(Math.cos(an) * r, Math.sin(an) * r);
      else ctx.lineTo(Math.cos(an) * r, Math.sin(an) * r);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.globalAlpha = a * 0.25;
    ctx.fillStyle = '#ffd25e';
    ctx.fill();
  } else {
    const col = m.kind === 'blink' ? '#c084fc' : '#7dd3fc';
    const r = 10 + 30 * Math.min(1, f * 2);
    ctx.strokeStyle = col;
    ctx.lineWidth = 3 * a + 1;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.stroke();
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const an = (i / 6) * TAU;
      ctx.beginPath();
      ctx.moveTo(Math.cos(an) * (r + 3), Math.sin(an) * (r + 3));
      ctx.lineTo(Math.cos(an) * (r + 11), Math.sin(an) * (r + 11));
      ctx.stroke();
    }
  }
  ctx.restore();
}

/* ----------------------------- Projectiles ------------------------------- */

function crescent(ctx: CanvasRenderingContext2D, r: number, thick: number): void {
  ctx.beginPath();
  ctx.arc(0, 0, r, -1.1, 1.1);
  ctx.arc(-thick * 0.55, 0, r * 0.88, 1.0, -1.0, true);
  ctx.closePath();
}

function drawProjectile(ctx: CanvasRenderingContext2D, p: EnemyProjectile, t: number): void {
  const tele = Math.max(0.0001, p.telegraphDuration);
  const prog = Math.min(1, p.age / tele);
  const warm = p.predictive ? '#ff8a3d' : p.color;
  switch (p.kind) {
    case 'bolt': {
      const col = p.predictive ? '#ffb347' : p.color;
      ctx.save();
      ctx.translate(p.pos.x, p.pos.y);
      ctx.rotate(p.angle);
      if (!p.active) {
        ctx.strokeStyle = p.predictive ? 'rgba(255,90,200,0.55)' : 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([8, 8]);
        ctx.lineDashOffset = -t * 40;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.max(300, p.speed * 0.8), 0);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 0.4 + 0.3 * prog;
      }
      ctx.globalCompositeOperation = 'lighter';
      const wake = ctx.createLinearGradient(0, 0, -70, 0);
      wake.addColorStop(0, col);
      wake.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = wake;
      ctx.beginPath();
      ctx.moveTo(0, -p.radius * 0.7);
      ctx.lineTo(-70, 0);
      ctx.lineTo(0, p.radius * 0.7);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.beginPath();
      ctx.moveTo(p.radius * 2.2, 0);
      ctx.lineTo(0, -p.radius);
      ctx.lineTo(-p.radius, 0);
      ctx.lineTo(0, p.radius);
      ctx.closePath();
      ctx.fillStyle = col;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      if (p.predictive) {
        ctx.strokeStyle = '#ff4fd8';
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 1.7, 0, TAU);
        ctx.stroke();
      }
      glow(ctx, 0, 0, p.radius * 3.2, col, 0.6);
      ctx.restore();
      break;
    }
    case 'aoe_ring': {
      const cx = p.pos.x;
      const cy = p.pos.y;
      const R = p.radius;
      if (!p.active) {
        ctx.strokeStyle = warm;
        ctx.lineWidth = 2.5;
        ctx.globalAlpha = 0.9;
        ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 0.16 + 0.3 * prog;
        ctx.fillStyle = warm;
        ctx.beginPath();
        ctx.arc(cx, cy, R * prog, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 0.8;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, R * prog, 0, TAU);
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else {
        const f = Math.min(1, (p.age - tele) / 0.25);
        ctx.globalAlpha = 1 - f * 0.8;
        ctx.fillStyle = f < 0.4 ? '#ffffff' : p.color;
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.stroke();
        glow(ctx, cx, cy, R * 1.4, p.color, 0.6);
        ctx.globalAlpha = 1;
      }
      break;
    }
    case 'beam': {
      const L = p.length ?? 900;
      const Wd = p.width ?? p.radius * 2;
      ctx.save();
      ctx.translate(p.origin.x, p.origin.y);
      ctx.rotate(p.angle);
      if (!p.active) {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = 0.07 + 0.1 * prog;
        ctx.fillRect(0, -Wd / 2, L, Wd);
        ctx.globalAlpha = 0.85;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2;
        ctx.strokeRect(0, -Wd / 2, L, Wd);
        // converging inner lines
        const inset = (Wd / 2) * (1 - prog) ;
        ctx.setLineDash([14, 10]);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, -inset);
        ctx.lineTo(L, -inset);
        ctx.moveTo(0, inset);
        ctx.lineTo(L, inset);
        ctx.stroke();
        ctx.setLineDash([]);
        glow(ctx, 0, 0, Wd * 0.9, p.color, 0.4 + 0.5 * prog);
      } else {
        const fade = Math.max(0.3, 1 - Math.max(0, (p.age - tele) / Math.max(0.1, p.maxAge - tele)) * 0.5);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.5 * fade;
        ctx.fillStyle = p.color;
        ctx.fillRect(0, -Wd * 0.85, L, Wd * 1.7);
        ctx.globalAlpha = fade;
        ctx.fillStyle = p.color;
        ctx.fillRect(0, -Wd / 2, L, Wd);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, -Wd * 0.2, L, Wd * 0.4);
        glow(ctx, 0, 0, Wd * 1.4, '#ffffff', 0.8);
      }
      ctx.restore();
      break;
    }
    case 'boomerang': {
      ctx.save();
      ctx.translate(p.pos.x, p.pos.y);
      const spin = t * 14 + p.age * 4;
      const vx = p.vel.x;
      const vy = p.vel.y;
      const sp = Math.hypot(vx, vy) || 1;
      for (let i = 4; i >= 1; i--) {
        ctx.save();
        ctx.translate((-vx / sp) * i * 9, (-vy / sp) * i * 9);
        ctx.rotate(spin - i * 0.5);
        ctx.globalAlpha = 0.14 * (5 - i);
        ctx.fillStyle = p.color;
        crescent(ctx, p.radius * 1.4, p.radius * 0.7);
        ctx.fill();
        ctx.restore();
      }
      ctx.rotate(spin);
      for (let i = 0; i < 2; i++) {
        ctx.save();
        ctx.rotate(i * Math.PI);
        ctx.fillStyle = p.returning ? '#ffffff' : p.color;
        crescent(ctx, p.radius * 1.4, p.radius * 0.7);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
      }
      glow(ctx, 0, 0, p.radius * 2.8, p.color, 0.5);
      ctx.restore();
      break;
    }
    case 'splitter': {
      const near = p.maxAge > 0 ? Math.min(1, Math.max(0, (p.age / p.maxAge - 0.6) / 0.4)) : 0;
      const pulse = 1 + 0.12 * Math.sin(t * (8 + near * 20));
      ctx.save();
      ctx.translate(p.pos.x, p.pos.y);
      ctx.rotate(p.angle);
      glow(ctx, 0, 0, p.radius * (3 + near * 2), p.color, 0.5 + 0.4 * near);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * pulse, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 0.4, 0, TAU);
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = near > 0.5 ? '#ffffff' : p.color;
      ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 2 + Math.PI / 4);
        ctx.globalAlpha = 0.5 + 0.5 * near;
        ctx.beginPath();
        ctx.moveTo(p.radius * 1.3, 0);
        ctx.lineTo(p.radius * (1.9 + near * 0.8), 0);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      break;
    }
  }
}

/* ----------------------------- Targets / shots ---------------------------- */

function drawTarget(ctx: CanvasRenderingContext2D, tg: TrainingTarget, t: number): void {
  ctx.save();
  ctx.translate(tg.pos.x, tg.pos.y);
  const hover = Math.sin(t * 2 + tg.age) * 1.5;
  ctx.translate(0, hover);
  const r = tg.radius;
  const fl = tg.hitFlash;
  glow(ctx, 0, 0, r * 2.4, fl > 0 ? '#ffffff' : '#f472b6', 0.35 + 0.5 * fl);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fillStyle = fl > 0.05 ? `rgba(255,255,255,${0.4 + 0.6 * fl})` : '#1a1030';
  ctx.fill();
  ctx.strokeStyle = '#f472b6';
  ctx.lineWidth = 2;
  ctx.stroke();
  // HP arc
  const hp = tg.maxHp > 0 ? Math.max(0, tg.hp / tg.maxHp) : 0;
  ctx.strokeStyle = hp > 0.5 ? '#34f5a8' : hp > 0.25 ? '#facc15' : '#fb7185';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, r + 5, -Math.PI / 2, -Math.PI / 2 + TAU * hp);
  ctx.stroke();
  // inner diamond
  ctx.rotate(t * 1.6 + tg.age);
  const d = r * 0.6;
  ctx.beginPath();
  ctx.moveTo(0, -d);
  ctx.lineTo(d, 0);
  ctx.lineTo(0, d);
  ctx.lineTo(-d, 0);
  ctx.closePath();
  ctx.fillStyle = fl > 0.05 ? '#ffffff' : '#f9a8d4';
  ctx.fill();
  ctx.restore();
}

function drawPlayerShot(ctx: CanvasRenderingContext2D, s: PlayerSkillshot): void {
  ctx.save();
  ctx.translate(s.pos.x, s.pos.y);
  ctx.rotate(s.angle);
  ctx.globalCompositeOperation = 'lighter';
  if (s.kind === 'q_bolt') {
    const g = ctx.createLinearGradient(0, 0, -90, 0);
    g.addColorStop(0, s.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, -s.radius);
    ctx.lineTo(-90, 0);
    ctx.lineTo(0, s.radius);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.beginPath();
    ctx.moveTo(s.radius * 2.6, 0);
    ctx.lineTo(0, -s.radius * 0.8);
    ctx.lineTo(-s.radius, 0);
    ctx.lineTo(0, s.radius * 0.8);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 2;
    ctx.stroke();
    glow(ctx, 0, 0, s.radius * 3.5, s.color, 0.8);
  } else {
    const R = s.radius * 1.4;
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(-14, 0, R, -1.15, 1.15);
    ctx.arc(-30, 0, R * 0.95, 1.0, -1.0, true);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(-6, 0, R, -1.15, 1.15);
    ctx.arc(-6 - R * 0.35, 0, R * 0.86, 1.05, -1.05, true);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-6, 0, R, -1.1, 1.1);
    ctx.stroke();
    glow(ctx, 0, 0, R * 1.4, s.color, 0.5);
  }
  ctx.restore();
}

/* ----------------------------- Cursor ------------------------------------ */

function drawCursor(ctx: CanvasRenderingContext2D, pos: Vec2, scale: number, tint: string, t: number): void {
  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';
  ctx.shadowColor = tint;
  ctx.shadowBlur = 8;
  ctx.strokeStyle = tint;
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 2 + Math.PI / 4);
    ctx.beginPath();
    ctx.moveTo(-5, -13);
    ctx.lineTo(0, -9);
    ctx.lineTo(5, -13);
    ctx.stroke();
    ctx.restore();
  }
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 0.6;
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + t * 0.5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 17, Math.sin(a) * 17);
    ctx.lineTo(Math.cos(a) * 21, Math.sin(a) * 21);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = tint;
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.arc(0, 0, 2.2, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/* ----------------------------- Main -------------------------------------- */

export function renderGameFrame(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  vfx: VfxSystem,
  settings: MouseSettings,
  cursorScreen: Vec2,
  viewportW: number,
  viewportH: number,
  timeSec: number,
): void {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#03050c';
  ctx.fillRect(0, 0, viewportW, viewportH);
  ctx.restore();

  const cam = state.camera;
  const sh = cam.shake;
  const ox = sh > 0 ? (Math.random() - 0.5) * sh : 0;
  const oy = sh > 0 ? (Math.random() - 0.5) * sh : 0;
  const tx = viewportW / 2 - cam.x + ox;
  const ty = viewportH / 2 - cam.y + oy;

  ctx.save();
  ctx.translate(tx, ty);
  ctx.lineJoin = 'round';

  drawArena(ctx, state, cam.x - viewportW / 2, cam.y - viewportH / 2, cam.x + viewportW / 2, cam.y + viewportH / 2, timeSec);

  for (const m of state.moveMarkers) drawMarker(ctx, m);

  const p = state.player;
  const def = getCharacter(state.characterId);
  const cursorWorld: Vec2 = { x: cursorScreen.x - tx, y: cursorScreen.y - ty };

  if (settings.showRangeIndicators && state.phase !== 'menu') {
    ctx.save();
    ctx.strokeStyle = def.primaryColor;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([2, 8]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.pos.x, p.pos.y);
    ctx.lineTo(cursorWorld.x, cursorWorld.y);
    ctx.stroke();
    if (p.blinkCooldown <= 0) {
      ctx.globalAlpha = 0.2;
      ctx.beginPath();
      ctx.arc(p.pos.x, p.pos.y, BLINK_RANGE_HINT, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ground telegraphs first (aoe + beam) so bolts/characters stay on top
  for (const pr of state.projectiles) if (pr.kind === 'aoe_ring' || pr.kind === 'beam') drawProjectile(ctx, pr, timeSec);
  for (const tg of state.targets) drawTarget(ctx, tg, timeSec);
  drawCharacter(ctx, state, timeSec, settings.showHitboxes);
  for (const s of state.playerShots) drawPlayerShot(ctx, s);
  for (const pr of state.projectiles) if (pr.kind !== 'aoe_ring' && pr.kind !== 'beam') drawProjectile(ctx, pr, timeSec);

  if (settings.showHitboxes) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,80,110,0.8)';
    ctx.lineWidth = 1;
    for (const pr of state.projectiles) {
      if (!pr.active || pr.kind === 'beam' || pr.kind === 'aoe_ring') continue;
      ctx.beginPath();
      ctx.arc(pr.pos.x, pr.pos.y, pr.radius, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }

  vfx.render(ctx);
  ctx.restore();

  // vignette
  ctx.save();
  const vg = ctx.createRadialGradient(viewportW / 2, viewportH / 2, Math.min(viewportW, viewportH) * 0.45, viewportW / 2, viewportH / 2, Math.hypot(viewportW, viewportH) * 0.6);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, viewportW, viewportH);
  if (p.hitFlashTimer > 0) {
    ctx.fillStyle = `rgba(255,40,80,${Math.min(0.3, p.hitFlashTimer)})`;
    ctx.fillRect(0, 0, viewportW, viewportH);
  }
  ctx.restore();

  // cursor
  let hovering = false;
  for (const tg of state.targets) {
    if (Math.hypot(tg.pos.x - cursorWorld.x, tg.pos.y - cursorWorld.y) <= tg.radius + 6) { hovering = true; break; }
  }
  const firing = p.castAnimTimer > 0 && (p.castKind === 'q' || p.castKind === 'w');
  const tint = firing ? '#ffd25e' : hovering ? '#ff6fb5' : '#7ff7ff';
  drawCursor(ctx, cursorScreen, settings.cursorScale, tint, timeSec);
}

/**
 * DodgeTrainer — original character models (top-down stylized cyber-esports vector art).
 * All artwork is procedurally drawn here; nothing is copied from any other game.
 *
 * Local drawing frame: +x = forward (facing), +y = character's right-hand side (screen-down when facing +x).
 */
import { getCharacter } from '../types/game';
import type { CharacterId, GameState, PlayerCastKind, PlayerState } from '../types/game';

interface Pose {
  t: number;
  phase: number;
  moving: boolean;
  /** 0..1 stop-pose blend */
  stop: number;
  /** 0..1 cast flourish (1 = just cast) */
  cast: number;
  castKind: PlayerCastKind | null;
  speedFrac: number;
  flash: number;
}

interface Palette {
  p: string;
  s: string;
  a: string;
}

const TAU = Math.PI * 2;

function glowDot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha = 1): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  const prev = ctx.globalAlpha;
  const prevOp = ctx.globalCompositeOperation;
  ctx.globalAlpha = prev * alpha;
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.globalCompositeOperation = prevOp;
  ctx.globalAlpha = prev;
}

function poly(ctx: CanvasRenderingContext2D, pts: number[]): void {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
}

function shaded(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, a: string, b: string): CanvasGradient {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  return g;
}

/* -------------------------------------------------------------------------- */
/* VEXA — Vector Trickster                                                    */
/* -------------------------------------------------------------------------- */
function drawVexa(ctx: CanvasRenderingContext2D, c: Palette, o: Pose): void {
  const lean = o.moving ? 2.5 * o.speedFrac : 0;
  const wave = Math.sin(o.phase) ;
  // twin scarf ribbons
  for (const side of [-1, 1]) {
    ctx.beginPath();
    const baseY = side * 4;
    ctx.moveTo(-5, baseY);
    const len = o.stop > 0.5 ? 12 : 20 + (o.moving ? 8 * o.speedFrac : 0);
    const segs = 6;
    for (let i = 1; i <= segs; i++) {
      const f = i / segs;
      const sw = Math.sin(o.phase * (o.moving ? 1 : 0.4) + o.t * 3 - f * 3 + side) * (2 + f * 5) * (o.moving ? 1.2 : 0.6);
      ctx.lineTo(-5 - f * len, baseY + side * f * 3 + sw);
    }
    for (let i = segs; i >= 0; i--) {
      const f = i / segs;
      const sw = Math.sin(o.phase * (o.moving ? 1 : 0.4) + o.t * 3 - f * 3 + side) * (2 + f * 5) * (o.moving ? 1.2 : 0.6);
      ctx.lineTo(-5 - f * len, baseY + side * f * 3 + sw + 2.4 * (1 - f));
    }
    ctx.closePath();
    ctx.fillStyle = shaded(ctx, -5, 0, -30, 0, c.p, 'rgba(56,242,208,0)');
    ctx.fill();
  }
  ctx.save();
  ctx.translate(lean, 0);
  // legs/foot flicker
  const stride = Math.sin(o.phase) * 4 * (o.moving ? 1 : 0.1);
  ctx.fillStyle = c.s;
  ctx.fillRect(-7 + stride, -7, 7, 3.2);
  ctx.fillRect(-7 - stride, 3.8, 7, 3.2);
  // body (angular armor)
  poly(ctx, [11, 0, 3, -8, -7, -7, -9, 0, -7, 7, 3, 8]);
  ctx.fillStyle = shaded(ctx, 0, -8, 0, 8, c.s, '#06302c');
  ctx.fill();
  ctx.strokeStyle = c.p;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  poly(ctx, [9, 0, 3, -4.5, -4, -4, -4, 4, 3, 4.5]);
  ctx.fillStyle = c.p;
  ctx.globalAlpha *= 0.55;
  ctx.fill();
  ctx.globalAlpha /= 0.55;
  // head + V visor
  ctx.beginPath();
  ctx.arc(2, 0, 4.6, 0, TAU);
  ctx.fillStyle = '#0b1f24';
  ctx.fill();
  ctx.strokeStyle = c.a;
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(1, -3.2);
  ctx.lineTo(5, 0);
  ctx.lineTo(1, 3.2);
  ctx.stroke();
  glowDot(ctx, 5, 0, 7, c.a, 0.8);
  ctx.restore();

  // twin plasma daggers
  const bob = Math.sin(o.t * 4);
  for (const side of [-1, 1]) {
    ctx.save();
    if (o.stop > 0.01) {
      // crossed X in front, braced
      const k = o.stop;
      const bx = 8 * k + (1 - k) * (-1);
      const by = side * (1 - k) * 13;
      ctx.translate(bx + 4, by);
      ctx.rotate(side * (0.2 + 0.6 * k) * k + side * (1 - k) * 0.1);
      ctx.rotate(-side * 0.0);
    } else {
      let fx = 2 + (o.cast > 0 && (o.castKind === 'q' || o.castKind === 'w') ? 14 * o.cast : 0);
      if (o.moving) fx -= 2;
      ctx.translate(fx, side * (12.5 + bob * 0.8));
      ctx.rotate(side * -0.08 + Math.sin(o.t * 3 + side) * 0.06);
    }
    const L = 12;
    poly(ctx, [L, 0, 0, -2.2, -4, 0, 0, 2.2]);
    ctx.fillStyle = shaded(ctx, -4, 0, L, 0, c.s, '#ffffff');
    ctx.fill();
    ctx.strokeStyle = c.p;
    ctx.lineWidth = 0.9;
    ctx.stroke();
    glowDot(ctx, L - 2, 0, 8 + o.cast * 6, c.p, 0.7);
    ctx.restore();
  }
  if (o.stop > 0.3) {
    // foot-plant ring
    ctx.strokeStyle = c.a;
    ctx.globalAlpha *= 0.6 * o.stop;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 17, 17, 0, 0, TAU);
    ctx.setLineDash([3, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha /= 0.6 * o.stop;
  }
}

/* -------------------------------------------------------------------------- */
/* SOLARIS — Dawn Marksman                                                    */
/* -------------------------------------------------------------------------- */
function drawSolaris(ctx: CanvasRenderingContext2D, c: Palette, o: Pose): void {
  // orbital rune halo behind shoulders
  ctx.save();
  ctx.translate(-5, 0);
  const spin = o.stop > 0.5 ? 0 : o.t * 1.2;
  ctx.rotate(spin);
  const segs = 8;
  const hr = o.stop > 0.01 ? 17 + 2 * o.stop : 16;
  ctx.lineWidth = o.stop > 0.01 ? 2.6 : 2;
  ctx.lineCap = 'round';
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * TAU + 0.08;
    const a1 = ((i + 0.72) / segs) * TAU;
    ctx.strokeStyle = i % 2 ? c.p : c.a;
    ctx.globalAlpha *= 0.85;
    ctx.beginPath();
    ctx.arc(0, 0, hr, a0, a1);
    ctx.stroke();
    ctx.globalAlpha /= 0.85;
  }
  if (o.stop > 0.01) glowDot(ctx, 0, 0, 26, c.p, 0.4 * o.stop);
  ctx.restore();

  // gliding cloak hem
  const sway = Math.sin(o.phase * 0.5 + o.t * 2) * (o.moving ? 3 : 1);
  poly(ctx, [-2, -8, -14 - (o.moving ? 5 * o.speedFrac : 0), -10 + sway, -17, 0 + sway * 0.4, -14 - (o.moving ? 5 * o.speedFrac : 0), 10 + sway, -2, 8]);
  ctx.fillStyle = shaded(ctx, -2, 0, -17, 0, c.s, 'rgba(180,83,9,0.15)');
  ctx.fill();
  ctx.strokeStyle = c.p;
  ctx.lineWidth = 1;
  ctx.stroke();

  // shoulders + torso
  const rec = o.cast > 0 ? -3 * o.cast : 0;
  ctx.save();
  ctx.translate(rec, 0);
  ctx.beginPath();
  ctx.ellipse(-1, -7, 5, 3.6, 0.3, 0, TAU);
  ctx.ellipse(-1, 7, 5, 3.6, -0.3, 0, TAU);
  ctx.fillStyle = c.s;
  ctx.fill();
  ctx.strokeStyle = c.a;
  ctx.lineWidth = 0.9;
  ctx.stroke();
  poly(ctx, [8, 0, 3, -6, -6, -5, -7, 0, -6, 5, 3, 6]);
  ctx.fillStyle = shaded(ctx, -7, 0, 8, 0, '#3b2205', c.p);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(1, 0, 4.2, 0, TAU);
  ctx.fillStyle = '#fff4d6';
  ctx.fill();
  ctx.fillStyle = c.p;
  ctx.fillRect(2, -1.2, 4, 2.4);

  // crystalline twin-prong bow
  const fl = o.cast;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(7, side * 3);
    ctx.quadraticCurveTo(15, side * 11, 25 - fl * 2, side * 2.2);
    ctx.lineTo(27, side * 1.2);
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = c.a;
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.strokeStyle = c.p;
    ctx.stroke();
    glowDot(ctx, 26, side * 1.5, 5, c.a, 0.7);
  }
  // string / energy barrel
  ctx.strokeStyle = c.p;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(8, 0);
  ctx.lineTo(27, 0);
  ctx.stroke();
  if (fl > 0) glowDot(ctx, 27, 0, 10 + 18 * fl, '#ffe9a8', 0.9 * fl);
  else glowDot(ctx, 26, 0, 6, c.p, 0.5);
  ctx.restore();
}

/* -------------------------------------------------------------------------- */
/* KAIRO — Phase Duelist                                                      */
/* -------------------------------------------------------------------------- */
function drawKairo(ctx: CanvasRenderingContext2D, c: Palette, o: Pose): void {
  ctx.save();
  const crouch = o.stop;
  ctx.scale(1 + 0.08 * crouch, 1 - 0.2 * crouch);
  // jagged multi-segment cloak
  const n = 7;
  const flutter = (i: number): number => Math.sin(o.t * 9 + i * 1.3 + o.phase * 0.5) * (o.moving ? 3.5 : 1.2);
  const clen = 20 + (o.moving ? 10 * o.speedFrac : 0) - crouch * 6;
  ctx.beginPath();
  ctx.moveTo(-2, -7);
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    ctx.lineTo(-4 - f * 4 - clen * (i % 2 ? 0.62 : 1) * (1 - Math.abs(f - 0.5) * 0.9), -12 + f * 24 + flutter(i));
  }
  ctx.lineTo(-2, 7);
  ctx.closePath();
  ctx.fillStyle = shaded(ctx, -2, 0, -4 - clen, 0, '#2a1250', 'rgba(109,40,217,0.05)');
  ctx.fill();
  ctx.strokeStyle = c.p;
  ctx.lineWidth = 1;
  ctx.globalAlpha *= 0.8;
  ctx.stroke();
  ctx.globalAlpha /= 0.8;

  // twin curved phase-blades
  for (const side of [-1, 1]) {
    ctx.save();
    const pull = crouch > 0 ? -5 * crouch : 0;
    const thrust = o.cast > 0 ? 10 * o.cast : 0;
    ctx.translate(5 + pull + thrust, side * (10 - crouch * 3));
    ctx.rotate(side * (0.3 + crouch * 0.5));
    ctx.beginPath();
    ctx.arc(0, 0, 11, side > 0 ? -2.1 : 0.6, side > 0 ? -0.2 : 2.5 + 0.0);
    ctx.lineWidth = 3;
    ctx.strokeStyle = c.p;
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    glowDot(ctx, 8, side * -6, 7, c.p, 0.6);
    ctx.restore();
  }

  // body
  poly(ctx, [9, 0, 2, -7.5, -6, -5, -8, 0, -6, 5, 2, 7.5]);
  ctx.fillStyle = shaded(ctx, 0, -8, 0, 8, '#1b0b36', '#0a0414');
  ctx.fill();
  ctx.strokeStyle = c.s;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // hood
  ctx.beginPath();
  ctx.arc(2, 0, 5.4, 0, TAU);
  ctx.fillStyle = '#0a0414';
  ctx.fill();
  ctx.strokeStyle = c.p;
  ctx.lineWidth = 1;
  ctx.stroke();
  // twin eyes
  for (const side of [-1, 1]) {
    glowDot(ctx, 5.2, side * 2, 5, c.a, 0.9);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(5.2, side * 2, 1.4, 0.8, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/* -------------------------------------------------------------------------- */
/* AEGIS-9 — Bulwark Automaton                                                */
/* -------------------------------------------------------------------------- */
function hex(ctx: CanvasRenderingContext2D, r: number, rot: number): void {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = rot + (i / 6) * TAU;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawAegis(ctx: CanvasRenderingContext2D, c: Palette, o: Pose): void {
  // rear thrusters
  const thrust = o.moving ? 0.5 + 0.5 * o.speedFrac : 0.18;
  for (const side of [-1, 1]) {
    const fl = 6 + 14 * thrust * (0.8 + 0.2 * Math.sin(o.t * 40 + side));
    const g = ctx.createLinearGradient(-9, 0, -9 - fl, 0);
    g.addColorStop(0, c.a);
    g.addColorStop(1, 'rgba(125,211,252,0)');
    ctx.fillStyle = g;
    poly(ctx, [-9, side * 6 - 2.2, -9 - fl, side * 6, -9, side * 6 + 2.2]);
    ctx.fill();
  }
  // brake burst (reverse thrusters) on stop
  if (o.stop > 0.01) {
    for (const side of [-1, 1]) {
      const fl = 18 * o.stop;
      const g = ctx.createLinearGradient(12, 0, 12 + fl, 0);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(1, 'rgba(125,211,252,0)');
      ctx.fillStyle = g;
      poly(ctx, [10, side * 8 - 2.5, 10 + fl, side * 8, 10, side * 8 + 2.5]);
      ctx.fill();
    }
  }
  // hull
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, TAU);
  ctx.fillStyle = shaded(ctx, -10, -10, 10, 10, '#38586f', '#0c1b27');
  ctx.fill();
  ctx.strokeStyle = c.p;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // pauldrons
  const flare = o.cast;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(1, side * 12);
    ctx.rotate(side * -0.15);
    ctx.beginPath();
    ctx.rect(-6, -4.5, 13, 9);
    ctx.fillStyle = shaded(ctx, -6, -4, 7, 4, c.s, '#082f49');
    ctx.fill();
    ctx.strokeStyle = c.a;
    ctx.lineWidth = 1;
    ctx.stroke();
    // cannon
    ctx.fillStyle = '#e2f4ff';
    ctx.fillRect(7, -1.4, 5 + flare * 3, 2.8);
    if (flare > 0) glowDot(ctx, 13 + flare * 3, 0, 8 + 12 * flare, c.a, flare);
    ctx.restore();
  }
  // locked shield plates on stop
  if (o.stop > 0.01) {
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const a0 = -0.9 + i * 0.62 - 0.18;
      ctx.strokeStyle = i === 1 ? '#ffffff' : c.a;
      ctx.globalAlpha *= o.stop;
      ctx.beginPath();
      ctx.arc(0, 0, 19, a0, a0 + 0.46);
      ctx.stroke();
      ctx.globalAlpha /= o.stop || 1;
    }
  }
  // rotating hex core
  const rot = o.t * (o.stop > 0.5 ? 0.4 : 2.2);
  hex(ctx, 7, rot);
  ctx.fillStyle = '#05202f';
  ctx.fill();
  ctx.strokeStyle = c.a;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  hex(ctx, 3.6, -rot * 1.5);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  glowDot(ctx, 0, 0, 14, c.p, 0.85);
}

/* -------------------------------------------------------------------------- */

function drawBody(ctx: CanvasRenderingContext2D, id: CharacterId, o: Pose): void {
  const def = getCharacter(id);
  const pal: Palette = { p: def.primaryColor, s: def.secondaryColor, a: def.accentColor };
  switch (id) {
    case 'vexa':
      drawVexa(ctx, pal, o);
      break;
    case 'solaris':
      drawSolaris(ctx, pal, o);
      break;
    case 'kairo':
      drawKairo(ctx, pal, o);
      break;
    case 'aegis9':
      drawAegis(ctx, pal, o);
      break;
  }
}

function poseFrom(p: PlayerState, t: number): Pose {
  const stop = p.isStopped ? 1 : p.stopPoseTimer > 0 ? Math.min(1, p.stopPoseTimer / 0.12) : 0;
  const spd = Math.hypot(p.vel.x, p.vel.y);
  return {
    t,
    phase: p.runPhase,
    moving: p.isMoving && stop < 0.5,
    stop,
    cast: p.castKind && p.castAnimTimer > 0 ? Math.min(1, p.castAnimTimer / 0.3) : 0,
    castKind: p.castKind,
    speedFrac: Math.min(1, spd / Math.max(1, p.speed)),
    flash: p.hitFlashTimer > 0 ? Math.min(1, p.hitFlashTimer / 0.15) : 0,
  };
}

/** Draws the player's character in world space at `state.player.pos`. */
export function drawCharacter(ctx: CanvasRenderingContext2D, state: GameState, timeSec: number, showHitboxes: boolean): void {
  const p = state.player;
  const id = state.characterId;
  const def = getCharacter(id);
  const k = Math.max(0.6, p.radius / 13);
  const pose = poseFrom(p, timeSec);

  ctx.save();
  // phase-echo / blink / dash afterimages
  for (const ai of p.afterimages) {
    ctx.save();
    ctx.translate(ai.pos.x, ai.pos.y);
    ctx.rotate(ai.angle);
    ctx.scale(k, k);
    ctx.globalAlpha = Math.max(0, Math.min(1, ai.alpha)) * (id === 'kairo' ? 0.65 : 0.45);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = ai.color || def.primaryColor;
    ctx.strokeStyle = ai.color || def.primaryColor;
    ctx.lineWidth = 1.5;
    poly(ctx, [12, 0, 3, -9, -8, -7, -10, 0, -8, 7, 3, 9]);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // ground shadow
  ctx.save();
  ctx.translate(p.pos.x + 3, p.pos.y + 6);
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 15 * k, 11 * k, 0, 0, TAU);
  ctx.fill();
  ctx.restore();

  // ground glow
  glowDot(ctx, p.pos.x, p.pos.y, 36 * k, def.primaryColor, 0.22);

  // stop ring (world-aligned)
  if (pose.stop > 0) {
    ctx.save();
    ctx.translate(p.pos.x, p.pos.y);
    ctx.strokeStyle = def.accentColor;
    ctx.globalAlpha = 0.7 * pose.stop;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + Math.PI / 8;
      const r = 24 * k;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  // body
  ctx.save();
  ctx.translate(p.pos.x, p.pos.y);
  ctx.rotate(p.facingAngle);
  ctx.scale(k, k);
  if (p.invulnTimer > 0) ctx.globalAlpha = 0.65 + 0.35 * Math.sin(timeSec * 40);
  drawBody(ctx, id, pose);
  ctx.restore();

  // hit flash overlay
  if (pose.flash > 0) {
    glowDot(ctx, p.pos.x, p.pos.y, 30 * k, '#ffffff', 0.95 * pose.flash);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.5 * pose.flash;
    ctx.fillStyle = '#ff4466';
    ctx.beginPath();
    ctx.arc(p.pos.x, p.pos.y, 14 * k, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // graze shimmer: pulsing outer ring
  const shimmer = 0.5 + 0.5 * Math.sin(timeSec * 6);
  ctx.save();
  ctx.strokeStyle = def.accentColor;
  ctx.globalAlpha = 0.07 + 0.06 * shimmer;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(p.pos.x, p.pos.y, p.grazeRadius, 0, TAU);
  ctx.stroke();
  ctx.restore();

  if (showHitboxes) {
    ctx.save();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255,214,102,0.9)';
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(p.pos.x, p.pos.y, p.grazeRadius, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#ffffff';
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.pos.x, p.pos.y, p.radius, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/** Showcase render for Character Select cards. */
export function renderCharacterPreview(ctx: CanvasRenderingContext2D, characterId: CharacterId, width: number, height: number, timeSec: number): void {
  const def = getCharacter(characterId);
  ctx.save();
  ctx.clearRect(0, 0, width, height);
  const cx = width / 2;
  const cy = height / 2;
  const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(width, height) * 0.7);
  bg.addColorStop(0, '#16233a');
  bg.addColorStop(0.6, '#0a1020');
  bg.addColorStop(1, '#050810');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const s = Math.min(width, height) / 46;
  // pedestal
  ctx.save();
  ctx.translate(cx, cy + 4 * s);
  ctx.strokeStyle = def.primaryColor;
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 3; i++) {
    ctx.globalAlpha = 0.5 - i * 0.14;
    ctx.beginPath();
    ctx.ellipse(0, 0, (22 + i * 6) * s, (22 + i * 6) * s * 0.42, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.rotate(timeSec * 0.5);
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.arc(0, 0, 0.1, 0, TAU);
  ctx.stroke();
  ctx.restore();
  glowDot(ctx, cx, cy, Math.min(width, height) * 0.45, def.primaryColor, 0.25);

  // orbiting idle: gentle facing sweep + bob; periodic stop-pose demo
  const demoStop = Math.sin(timeSec * 0.9) > 0.8 ? 1 : 0;
  ctx.save();
  ctx.translate(cx, cy + Math.sin(timeSec * 1.6) * 1.2 * s);
  ctx.rotate(-0.5 + Math.sin(timeSec * 0.7) * 0.5);
  ctx.scale(s * 1.7, s * 1.7);
  drawBody(ctx, characterId, {
    t: timeSec,
    phase: timeSec * 3,
    moving: false,
    stop: demoStop,
    cast: Math.max(0, Math.sin(timeSec * 1.3 - 1.5)) > 0.97 ? 1 : 0,
    castKind: 'q',
    speedFrac: 0,
    flash: 0,
  });
  ctx.restore();
  ctx.restore();
}

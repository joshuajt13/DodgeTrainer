/**
 * DodgeTrainer — original particle / ring / callout VFX system (world-space).
 * Render this inside the camera transform. Particle count is hard-capped.
 */
import type { GameEvent } from '../types/game';

const TAU = Math.PI * 2;
const MAX_PARTICLES = 350;
const MAX_TEXTS = 28;

type Kind = 'spark' | 'ring' | 'line' | 'octa';

interface Particle {
  kind: Kind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  /** ring: final radius; line: length */
  grow: number;
  angle: number;
  drag: number;
  color: string;
}

interface FloatText {
  text: string;
  x: number;
  y: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export class VfxSystem {
  private particles: Particle[] = [];
  private texts: FloatText[] = [];

  clear(): void {
    this.particles.length = 0;
    this.texts.length = 0;
  }

  private add(p: Particle): void {
    if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
    this.particles.push(p);
  }

  private sparks(x: number, y: number, n: number, speed: number, color: string, life = 0.5, size = 2.4, baseAngle?: number, spread = TAU): void {
    for (let i = 0; i < n; i++) {
      const a = (baseAngle ?? 0) + (Math.random() - 0.5) * spread + (baseAngle === undefined ? Math.random() * TAU : 0);
      const sp = speed * (0.3 + Math.random() * 0.9);
      this.add({
        kind: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: 0, maxLife: life * (0.6 + Math.random() * 0.7), size: size * (0.6 + Math.random() * 0.8),
        grow: 0, angle: a, drag: 3, color,
      });
    }
  }

  private ring(x: number, y: number, r: number, color: string, life = 0.4, width = 3, kind: Kind = 'ring'): void {
    this.add({ kind, x, y, vx: 0, vy: 0, life: 0, maxLife: life, size: width, grow: r, angle: 0, drag: 0, color });
  }

  private lines(x: number, y: number, angle: number, n: number, color: string, len = 40): void {
    for (let i = 0; i < n; i++) {
      const a = angle + (Math.random() - 0.5) * 2.2;
      const sp = 260 + Math.random() * 380;
      this.add({
        kind: 'line', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0,
        maxLife: 0.22 + Math.random() * 0.18, size: 1.6, grow: len * (0.5 + Math.random()), angle: a, drag: 4, color,
      });
    }
  }

  private text(text: string, x: number, y: number, color: string, size = 16): void {
    if (this.texts.length >= MAX_TEXTS) this.texts.shift();
    this.texts.push({ text, x: x + (Math.random() - 0.5) * 14, y: y - 18, life: 0, maxLife: 0.95, color, size });
  }

  ingestEvents(events: GameEvent[]): void {
    for (const e of events) {
      const x = e.pos?.x;
      const y = e.pos?.y;
      if (x === undefined || y === undefined) continue;
      const col = e.color ?? '#38f2d0';
      const ang = e.angle ?? 0;
      switch (e.type) {
        case 'move_click':
          this.ring(x, y, 20, '#34f5a8', 0.3, 2);
          break;
        case 'stop_cmd':
          this.ring(x, y, 34, '#ffe08a', 0.35, 3, 'octa');
          this.sparks(x, y, 8, 120, '#fff4c2', 0.3);
          break;
        case 'cast_q':
          this.sparks(x, y, 10, 220, col, 0.3, 2.2, ang, 0.7);
          this.ring(x, y, 22, col, 0.25, 2);
          break;
        case 'cast_w':
          this.sparks(x, y, 16, 260, col, 0.35, 2.4, ang, 1.4);
          this.ring(x, y, 30, col, 0.3, 2.5);
          break;
        case 'dash':
          this.lines(x, y, ang + Math.PI, 12, col);
          this.ring(x, y, 36, col, 0.3, 2.5);
          break;
        case 'blink':
          this.lines(x, y, ang + Math.PI, 8, col, 50);
          this.lines(x, y, ang, 8, col, 50);
          this.ring(x, y, 54, '#ffffff', 0.35, 3);
          this.ring(x, y, 30, col, 0.45, 3);
          this.sparks(x, y, 18, 260, col, 0.5);
          this.text('BLINK!', x, y, col, 16);
          break;
        case 'graze':
          this.sparks(x, y, 7, 160, '#fff2a8', 0.3, 1.8);
          this.text('+GRAZE', x, y, '#fff2a8', 13);
          break;
        case 's_juke':
          this.ring(x, y, 60, '#ffe08a', 0.45, 3.5, 'octa');
          this.sparks(x, y, 16, 280, '#fff4c2', 0.45);
          this.text('S-JUKE!', x, y, '#ffe08a', 20);
          break;
        case 'target_hit':
          this.sparks(x, y, 8, 200, col, 0.3);
          this.text('HIT!', x, y, '#ffffff', 14);
          break;
        case 'target_kill':
          this.ring(x, y, 48, col, 0.4, 3);
          this.sparks(x, y, 24, 320, col, 0.6, 2.8);
          if (e.value) this.text(`+${Math.round(e.value)}`, x, y, '#fff2a8', 18);
          break;
        case 'player_hit':
          this.ring(x, y, 70, '#ff4d6d', 0.45, 4);
          this.sparks(x, y, 26, 380, '#ff7a90', 0.6, 3);
          this.sparks(x, y, 10, 200, '#ffffff', 0.4, 2);
          this.text('HIT!', x, y, '#ff4d6d', 20);
          break;
        case 'beam_fire':
          this.sparks(x, y, 18, 360, col, 0.4, 2.4, ang, 0.8);
          this.ring(x, y, 40, '#ffffff', 0.3, 3);
          break;
        case 'aoe_detonate':
          this.ring(x, y, 110, '#ffffff', 0.4, 4);
          this.ring(x, y, 70, col, 0.55, 3);
          this.sparks(x, y, 22, 300, col, 0.55);
          break;
        case 'orb_split':
          this.sparks(x, y, 12, 220, col, 0.4);
          this.ring(x, y, 28, col, 0.3, 2);
          break;
        case 'game_over':
          this.ring(x, y, 160, '#ff4d6d', 0.9, 4);
          this.sparks(x, y, 40, 420, '#ff7a90', 0.9, 3);
          break;
      }
    }
  }

  update(dt: number): void {
    const ps = this.particles;
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        ps[i] = ps[ps.length - 1];
        ps.pop();
        continue;
      }
      const d = Math.exp(-p.drag * dt);
      p.vx *= d;
      p.vy *= d;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    const ts = this.texts;
    for (let i = ts.length - 1; i >= 0; i--) {
      const t = ts[i];
      t.life += dt;
      t.y -= 36 * dt;
      if (t.life >= t.maxLife) ts.splice(i, 1);
    }
  }

  render(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const p of this.particles) {
      const f = p.life / p.maxLife;
      const a = 1 - f;
      ctx.globalAlpha = a;
      switch (p.kind) {
        case 'spark': {
          const r = p.size * (0.4 + a * 0.8);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, TAU);
          ctx.fill();
          ctx.globalAlpha = a * 0.3;
          ctx.beginPath();
          ctx.arc(p.x, p.y, r * 2.6, 0, TAU);
          ctx.fill();
          break;
        }
        case 'ring': {
          const e = 1 - (1 - f) * (1 - f);
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.size * a + 0.5;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 4 + p.grow * e, 0, TAU);
          ctx.stroke();
          break;
        }
        case 'octa': {
          const e = 1 - (1 - f) * (1 - f);
          const r = 4 + p.grow * e;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.size * a + 0.5;
          ctx.beginPath();
          for (let i = 0; i < 8; i++) {
            const an = (i / 8) * TAU + Math.PI / 8;
            const x = p.x + Math.cos(an) * r;
            const y = p.y + Math.sin(an) * r;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.closePath();
          ctx.stroke();
          break;
        }
        case 'line': {
          const len = p.grow * a;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.size;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - Math.cos(p.angle) * len, p.y - Math.sin(p.angle) * len);
          ctx.stroke();
          break;
        }
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const t of this.texts) {
      const f = t.life / t.maxLife;
      const pop = f < 0.12 ? 0.6 + (f / 0.12) * 0.6 : 1.2 - Math.min(0.2, (f - 0.12) * 0.4);
      ctx.globalAlpha = f < 0.6 ? 1 : 1 - (f - 0.6) / 0.4;
      ctx.font = `800 ${Math.round(t.size * pop)}px "Segoe UI", system-ui, sans-serif`;
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(3,6,14,0.9)';
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.restore();
  }
}

/**
 * DodgeTrainer — Enemy projectile archetypes, pattern spawner & training targets
 * -----------------------------------------------------------------------------
 * Pure TypeScript. Every random decision comes from the seeded PRNG on
 * `GameState.rngState`, so identical seeds + inputs replay identically.
 *
 * Five original archetypes:
 *   bolt      — fast linear plasma bolt (optionally predictive / velocity-led)
 *   aoe_ring  — delayed ground detonation ring
 *   beam      — charging wide beam fired from the arena edge
 *   boomerang — outward flight that reverses and returns
 *   splitter  — orb that bursts into four radial bolt shards mid-flight
 */

import type {
  EnemyProjectile,
  GameModeId,
  GameState,
  ProjectileKind,
  TrainingTarget,
  Vec2,
} from '../types/game';
import { getDifficulty, getGameMode } from '../types/game';
import {
  clamp,
  clampToArenaPoint,
  dist,
  normalize,
  nextRandom,
  randInt,
  randRange,
  vecFromAngle,
} from './math';

/* ========================================================================== *
 * Constants
 * ========================================================================== */

export const PROJECTILE_COLORS: Record<ProjectileKind | 'shard', string> = {
  bolt: '#ff5d8f',
  aoe_ring: '#ffb347',
  beam: '#c084fc',
  boomerang: '#34d399',
  splitter: '#60a5fa',
  shard: '#93c5fd',
};

/** Cap on live enemy projectiles for predictable frame cost. */
const MAX_LIVE_PROJECTILES = 420;

const ARENA_EDGE_MARGIN = 24;
const RING_ACTIVE_WINDOW = 0.18;
const BEAM_ACTIVE_WINDOW = 0.28;
const BEAM_LENGTH = 2400;
const BOOMERANG_SPAWN_DIST: [number, number] = [440, 580];
const SPLITTER_SPAWN_DIST: [number, number] = [420, 620];
const TARGET_MAX_AGE = 18;

/* ========================================================================== *
 * Per-state deterministic id counters
 * ========================================================================== */

const idCounters = new WeakMap<GameState, number>();

function nextId(state: GameState, prefix: string): string {
  const seq = (idCounters.get(state) ?? 0) + 1;
  idCounters.set(state, seq);
  return `${prefix}-${state.tick}-${seq}`;
}

/* ========================================================================== *
 * Mode spawn configuration
 * ========================================================================== */

export interface ModeSpawnConfig {
  /** Seconds between waves at scale 1. */
  baseInterval: number;
  /** Lower bound for the wave interval as difficulty ramps. */
  minInterval: number;
  /** Base projectiles per wave (inclusive range). */
  countMin: number;
  countMax: number;
  /** Relative likelihood for each archetype (need not sum to 1). */
  weights: Record<ProjectileKind, number>;
  /** Probability a spawned bolt is a velocity-led predictive shot. */
  predictiveChance: number;
  /** Multiplier applied to the predicted lead distance. */
  predictiveLeadMult: number;
  /** Bolt speed multiplier (mode flavour). */
  boltSpeedMult: number;
  /** Distance range from the player where bolts spawn. */
  boltDistance: [number, number];
  /** Multiplier on base AoE ring telegraph (0.95 / scale). */
  ringTelegraphMult: number;
  /** Offset range of AoE ring centers from the player's projected position. */
  ringOffset: [number, number];
  /** Multiplier on base beam telegraph (0.85 / scale). */
  beamTelegraphMult: number;
  /** Beam width range in world units. */
  beamWidth: [number, number];
  /** Grace delay before the first wave. */
  initialDelay: number;
  /** Whether this mode spawns training targets. */
  hasTargets: boolean;
}

const WEIGHTS = {
  skillshot: { bolt: 0.5, aoe_ring: 0.25, beam: 0.25, boomerang: 0, splitter: 0 },
  pure: { bolt: 0.32, aoe_ring: 0.2, beam: 0.16, boomerang: 0.16, splitter: 0.16 },
  juke: { bolt: 0.78, aoe_ring: 0.14, beam: 0.08, boomerang: 0, splitter: 0 },
  blink: { bolt: 0.18, aoe_ring: 0.4, beam: 0.42, boomerang: 0, splitter: 0 },
  barrage: { bolt: 0.06, aoe_ring: 0.2, beam: 0.16, boomerang: 0.28, splitter: 0.3 },
} satisfies Record<string, Record<ProjectileKind, number>>;

export const MODE_SPAWN_CONFIGS: Record<GameModeId, ModeSpawnConfig> = {
  'skillshot-dodge': {
    baseInterval: 1.6,
    minInterval: 0.55,
    countMin: 1,
    countMax: 2,
    weights: { ...WEIGHTS.skillshot },
    predictiveChance: 0.3,
    predictiveLeadMult: 1.0,
    boltSpeedMult: 1,
    boltDistance: [520, 800],
    ringTelegraphMult: 1,
    ringOffset: [130, 280],
    beamTelegraphMult: 1,
    beamWidth: [38, 52],
    initialDelay: 1.0,
    hasTargets: true,
  },
  'pure-dodge': {
    baseInterval: 1.5,
    minInterval: 0.45,
    countMin: 1,
    countMax: 2,
    weights: { ...WEIGHTS.pure },
    predictiveChance: 0.15,
    predictiveLeadMult: 1.0,
    boltSpeedMult: 1,
    boltDistance: [520, 820],
    ringTelegraphMult: 1,
    ringOffset: [140, 300],
    beamTelegraphMult: 1,
    beamWidth: [38, 52],
    initialDelay: 0.9,
    hasTargets: false,
  },
  's-juke': {
    baseInterval: 1.2,
    minInterval: 0.42,
    countMin: 1,
    countMax: 2,
    weights: { ...WEIGHTS.juke },
    predictiveChance: 0.9,
    predictiveLeadMult: 1.25,
    boltSpeedMult: 1.18,
    boltDistance: [420, 620],
    ringTelegraphMult: 0.95,
    ringOffset: [150, 280],
    beamTelegraphMult: 1,
    beamWidth: [38, 52],
    initialDelay: 0.75,
    hasTargets: false,
  },
  'blink-react': {
    baseInterval: 1.35,
    minInterval: 0.4,
    countMin: 1,
    countMax: 2,
    weights: { ...WEIGHTS.blink },
    predictiveChance: 0.35,
    predictiveLeadMult: 1.05,
    boltSpeedMult: 1.1,
    boltDistance: [420, 640],
    ringTelegraphMult: 0.62,
    ringOffset: [70, 170],
    beamTelegraphMult: 0.58,
    beamWidth: [44, 52],
    initialDelay: 0.85,
    hasTargets: false,
  },
  barrage: {
    baseInterval: 1.05,
    minInterval: 0.34,
    countMin: 2,
    countMax: 3,
    weights: { ...WEIGHTS.barrage },
    predictiveChance: 0.15,
    predictiveLeadMult: 1.0,
    boltSpeedMult: 1,
    boltDistance: [480, 760],
    ringTelegraphMult: 0.9,
    ringOffset: [120, 260],
    beamTelegraphMult: 0.85,
    beamWidth: [38, 52],
    initialDelay: 0.55,
    hasTargets: false,
  },
};

export function getModeSpawnConfig(mode: GameModeId): ModeSpawnConfig {
  return MODE_SPAWN_CONFIGS[getGameMode(mode).id];
}

/** Difficulty scale multiplied by the run's accumulated ramp (bounded). */
function combinedScale(state: GameState): number {
  const diff = getDifficulty(state.difficulty);
  const ramp = Number.isFinite(state.difficultyScale) ? Math.max(1, state.difficultyScale) : 1;
  return Math.min(2.6, diff.scale * ramp);
}

/* ========================================================================== *
 * Spawn geometry helpers
 * ========================================================================== */

/**
 * Deterministically pick a point on a ring around the player that stays inside
 * the arena, with a guard so clamping never collapses it onto the player.
 */
function pickRingPoint(
  state: GameState,
  minDistance: number,
  maxDistance: number,
  margin = ARENA_EDGE_MARGIN,
): Vec2 {
  const playerPos = state.player.pos;
  for (let attempt = 0; attempt < 8; attempt++) {
    const angle = nextRandom(state) * Math.PI * 2;
    const distance = randRange(state, minDistance, maxDistance);
    const candidate = clampToArenaPoint(
      state.arenaWidth,
      state.arenaHeight,
      {
        x: playerPos.x + Math.cos(angle) * distance,
        y: playerPos.y + Math.sin(angle) * distance,
      },
      margin,
    );
    const minAcceptable = Math.min(minDistance * 0.55, 200);
    if (dist(candidate, playerPos) >= minAcceptable) return candidate;
  }
  // Fallback: step from the player toward the arena center.
  const toCenter = normalize({
    x: state.arenaWidth / 2 - playerPos.x,
    y: state.arenaHeight / 2 - playerPos.y,
  });
  const dir = toCenter.x === 0 && toCenter.y === 0 ? { x: 1, y: 0 } : toCenter;
  return clampToArenaPoint(
    state.arenaWidth,
    state.arenaHeight,
    {
      x: playerPos.x + dir.x * minDistance,
      y: playerPos.y + dir.y * minDistance,
    },
    margin,
  );
}

/** Pick a point on the arena boundary, roughly in the player's neighborhood. */
function pickBeamOrigin(state: GameState): Vec2 {
  const player = state.player.pos;
  const w = state.arenaWidth;
  const h = state.arenaHeight;
  const edge = randInt(state, 0, 3);
  if (edge === 0 || edge === 1) {
    const y = clamp(player.y + randRange(state, -300, 300), 80, h - 80);
    return { x: edge === 0 ? 0 : w, y };
  }
  const x = clamp(player.x + randRange(state, -340, 340), 80, w - 80);
  return { x, y: edge === 2 ? 0 : h };
}

/* ========================================================================== *
 * Archetype spawners
 * ========================================================================== */

export interface BoltSpawnOptions {
  origin?: Vec2;
  angle?: number;
  predictive?: boolean;
  leadMult?: number;
  speed?: number;
  radius?: number;
  telegraphDuration?: number;
  maxAge?: number;
  color?: string;
}

/** Spawn a fast linear plasma bolt. Predictive bolts lead the player's velocity. */
export function spawnBolt(state: GameState, opts: BoltSpawnOptions = {}): EnemyProjectile {
  const cfg = getModeSpawnConfig(state.mode);
  const scale = combinedScale(state);
  const player = state.player;

  const origin = opts.origin
    ? { ...opts.origin }
    : pickRingPoint(state, cfg.boltDistance[0], cfg.boltDistance[1]);

  const predictive = opts.predictive === true;
  const speed = opts.speed ?? randRange(state, 380, 560) * scale * cfg.boltSpeedMult;
  const radius = opts.radius ?? 11;
  const telegraphDuration = opts.telegraphDuration ?? 0.22;
  const maxAge = opts.maxAge ?? 5.0;

  let angle: number;
  if (opts.angle !== undefined) {
    angle = opts.angle;
  } else if (predictive) {
    const d = Math.max(1, dist(origin, player.pos));
    const flightTime = d / Math.max(1, speed);
    const lead = flightTime * (opts.leadMult ?? cfg.predictiveLeadMult ?? 1);
    const aim = {
      x: player.pos.x + player.vel.x * lead,
      y: player.pos.y + player.vel.y * lead,
    };
    angle = Math.atan2(aim.y - origin.y, aim.x - origin.x);
  } else {
    angle = Math.atan2(player.pos.y - origin.y, player.pos.x - origin.x);
    angle += randRange(state, -0.035, 0.035);
  }

  const projectile: EnemyProjectile = {
    id: nextId(state, 'bolt'),
    kind: 'bolt',
    pos: { ...origin },
    vel: { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
    origin: { ...origin },
    radius,
    angle,
    speed,
    age: 0,
    maxAge,
    telegraphDuration,
    active: false,
    grazed: false,
    dodged: false,
    predictive,
    dangerStartTime: state.stats.elapsed + telegraphDuration,
    color: opts.color ?? PROJECTILE_COLORS.bolt,
  };
  state.projectiles.push(projectile);
  return projectile;
}

export interface AoeRingSpawnOptions {
  pos?: Vec2;
  radius?: number;
  telegraphDuration?: number;
  activeDuration?: number;
  color?: string;
}

/** Spawn a delayed ground AoE ring near / ahead of the player. */
export function spawnAoeRing(state: GameState, opts: AoeRingSpawnOptions = {}): EnemyProjectile {
  const cfg = getModeSpawnConfig(state.mode);
  const scale = combinedScale(state);
  const player = state.player;

  const telegraphDuration =
    opts.telegraphDuration ??
    Math.max(0.28, (0.95 / Math.max(0.35, scale)) * cfg.ringTelegraphMult);
  const activeDuration = opts.activeDuration ?? RING_ACTIVE_WINDOW;
  const radius = opts.radius ?? randRange(state, 68, 95);

  let center: Vec2;
  if (opts.pos) {
    center = clampToArenaPoint(state.arenaWidth, state.arenaHeight, opts.pos, 30);
  } else {
    const lead = randRange(state, 0.22, 0.55);
    const offsetAngle = nextRandom(state) * Math.PI * 2;
    const offsetMag = randRange(state, cfg.ringOffset[0], cfg.ringOffset[1]);
    center = clampToArenaPoint(
      state.arenaWidth,
      state.arenaHeight,
      {
        x: player.pos.x + player.vel.x * lead + Math.cos(offsetAngle) * offsetMag,
        y: player.pos.y + player.vel.y * lead + Math.sin(offsetAngle) * offsetMag,
      },
      34,
    );
  }

  const projectile: EnemyProjectile = {
    id: nextId(state, 'aoe'),
    kind: 'aoe_ring',
    pos: { ...center },
    origin: { ...center },
    vel: { x: 0, y: 0 },
    radius,
    angle: nextRandom(state) * Math.PI * 2,
    speed: 0,
    age: 0,
    maxAge: telegraphDuration + activeDuration,
    telegraphDuration,
    active: false,
    grazed: false,
    dodged: false,
    predictive: false,
    dangerStartTime: state.stats.elapsed + telegraphDuration,
    color: opts.color ?? PROJECTILE_COLORS.aoe_ring,
  };
  state.projectiles.push(projectile);
  return projectile;
}

export interface BeamSpawnOptions {
  origin?: Vec2;
  angle?: number;
  width?: number;
  telegraphDuration?: number;
  activeDuration?: number;
  length?: number;
  color?: string;
}

/** Spawn a charging wide beam that fires from the arena edge across the arena. */
export function spawnBeam(state: GameState, opts: BeamSpawnOptions = {}): EnemyProjectile {
  const cfg = getModeSpawnConfig(state.mode);
  const scale = combinedScale(state);
  const player = state.player;

  const telegraphDuration =
    opts.telegraphDuration ??
    Math.max(0.26, (0.85 / Math.max(0.35, scale)) * cfg.beamTelegraphMult);
  const activeDuration = opts.activeDuration ?? BEAM_ACTIVE_WINDOW;
  const width = opts.width ?? randRange(state, cfg.beamWidth[0], cfg.beamWidth[1]);
  const length = opts.length ?? BEAM_LENGTH;

  const origin = opts.origin ? { ...opts.origin } : pickBeamOrigin(state);
  let angle: number;
  if (opts.angle !== undefined) {
    angle = opts.angle;
  } else {
    angle = Math.atan2(player.pos.y - origin.y, player.pos.x - origin.x);
    angle += randRange(state, -0.02, 0.02);
  }

  const projectile: EnemyProjectile = {
    id: nextId(state, 'beam'),
    kind: 'beam',
    pos: { ...origin },
    origin: { ...origin },
    vel: { x: 0, y: 0 },
    radius: width / 2,
    length,
    width,
    angle,
    speed: 0,
    age: 0,
    maxAge: telegraphDuration + activeDuration,
    telegraphDuration,
    active: false,
    grazed: false,
    dodged: false,
    predictive: false,
    dangerStartTime: state.stats.elapsed + telegraphDuration,
    color: opts.color ?? PROJECTILE_COLORS.beam,
  };
  state.projectiles.push(projectile);
  return projectile;
}

export interface BoomerangSpawnOptions {
  origin?: Vec2;
  angle?: number;
  speed?: number;
  radius?: number;
  telegraphDuration?: number;
  maxAge?: number;
  color?: string;
}

/** Spawn a boomerang that flies outward, then reverses and returns. */
export function spawnBoomerang(
  state: GameState,
  opts: BoomerangSpawnOptions = {},
): EnemyProjectile {
  const scale = combinedScale(state);
  const player = state.player;
  const origin = opts.origin
    ? { ...opts.origin }
    : pickRingPoint(state, BOOMERANG_SPAWN_DIST[0], BOOMERANG_SPAWN_DIST[1]);

  let angle: number;
  if (opts.angle !== undefined) {
    angle = opts.angle;
  } else {
    const base = Math.atan2(player.pos.y - origin.y, player.pos.x - origin.x);
    const side = nextRandom(state) < 0.5 ? -1 : 1;
    const perp = side * randRange(state, 25, 115);
    const aim = {
      x: player.pos.x + Math.cos(base + Math.PI / 2) * perp,
      y: player.pos.y + Math.sin(base + Math.PI / 2) * perp,
    };
    angle = Math.atan2(aim.y - origin.y, aim.x - origin.x);
  }

  const speed = opts.speed ?? randRange(state, 300, 380) * scale;
  const radius = opts.radius ?? 16;
  const telegraphDuration = opts.telegraphDuration ?? 0.25;
  const maxAge = opts.maxAge ?? randRange(state, 3.0, 3.6);

  const projectile: EnemyProjectile = {
    id: nextId(state, 'boom'),
    kind: 'boomerang',
    pos: { ...origin },
    vel: { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
    origin: { ...origin },
    radius,
    width: 18,
    angle,
    speed,
    age: 0,
    maxAge,
    telegraphDuration,
    active: false,
    returning: false,
    grazed: false,
    dodged: false,
    predictive: false,
    dangerStartTime: state.stats.elapsed + telegraphDuration,
    color: opts.color ?? PROJECTILE_COLORS.boomerang,
  };
  state.projectiles.push(projectile);
  return projectile;
}

export interface SplitterSpawnOptions {
  origin?: Vec2;
  angle?: number;
  speed?: number;
  radius?: number;
  telegraphDuration?: number;
  maxAge?: number;
  color?: string;
}

/** Spawn a medium-speed orb that splits into four radial bolt shards. */
export function spawnSplitter(state: GameState, opts: SplitterSpawnOptions = {}): EnemyProjectile {
  const scale = combinedScale(state);
  const player = state.player;
  const origin = opts.origin
    ? { ...opts.origin }
    : pickRingPoint(state, SPLITTER_SPAWN_DIST[0], SPLITTER_SPAWN_DIST[1]);

  const speed = opts.speed ?? randRange(state, 220, 290) * scale;
  let angle: number;
  if (opts.angle !== undefined) {
    angle = opts.angle;
  } else {
    const d = Math.max(1, dist(origin, player.pos));
    const flightTime = d / Math.max(1, speed);
    const lead = flightTime * 0.55;
    const aim = {
      x: player.pos.x + player.vel.x * lead,
      y: player.pos.y + player.vel.y * lead,
    };
    angle = Math.atan2(aim.y - origin.y, aim.x - origin.x);
  }

  const radius = opts.radius ?? 22;
  const telegraphDuration = opts.telegraphDuration ?? 0.3;
  const maxAge = opts.maxAge ?? randRange(state, 1.9, 2.4);

  const projectile: EnemyProjectile = {
    id: nextId(state, 'split'),
    kind: 'splitter',
    pos: { ...origin },
    vel: { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
    origin: { ...origin },
    radius,
    angle,
    speed,
    age: 0,
    maxAge,
    telegraphDuration,
    active: false,
    hasSplit: false,
    grazed: false,
    dodged: false,
    predictive: false,
    dangerStartTime: state.stats.elapsed + telegraphDuration,
    color: opts.color ?? PROJECTILE_COLORS.splitter,
  };
  state.projectiles.push(projectile);
  return projectile;
}

/** Emit four radial bolt shards from a splitting orb. */
export function spawnSplitterShards(
  state: GameState,
  parent: EnemyProjectile,
): EnemyProjectile[] {
  const scale = combinedScale(state);
  const baseAngle = nextRandom(state) * Math.PI * 2;
  const shards: EnemyProjectile[] = [];
  for (let i = 0; i < 4; i++) {
    const angle = baseAngle + (i * Math.PI) / 2;
    const speed = randRange(state, 320, 380) * scale;
    const telegraphDuration = 0.12;
    const shard: EnemyProjectile = {
      id: nextId(state, 'shard'),
      kind: 'bolt',
      pos: { ...parent.pos },
      vel: { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
      origin: { ...parent.pos },
      radius: 9,
      angle,
      speed,
      age: 0,
      maxAge: 1.8,
      telegraphDuration,
      active: false,
      grazed: false,
      dodged: false,
      predictive: false,
      dangerStartTime: state.stats.elapsed + telegraphDuration,
      color: PROJECTILE_COLORS.shard,
    };
    state.projectiles.push(shard);
    shards.push(shard);
  }
  return shards;
}

/* ========================================================================== *
 * Training targets (Skillshot Dodge mode)
 * ========================================================================== */

const targetOrbits = new WeakMap<TrainingTarget, { omega: number }>();

export type TrainingTargetKind = 'moving' | 'orbiting';

/** Spawn a drifting (200 pts) or arena-orbiting (350 pts) training target. */
export function spawnTrainingTarget(
  state: GameState,
  kind?: TrainingTargetKind,
): TrainingTarget {
  const orbit = kind ? kind === 'orbiting' : nextRandom(state) < 0.45;
  const w = state.arenaWidth;
  const h = state.arenaHeight;

  if (orbit) {
    const cx = w / 2;
    const cy = h / 2;
    const maxRadius = Math.max(220, Math.min(w, h) / 2 - 140);
    const radius = randRange(state, 200, maxRadius);
    const orbitAngle = nextRandom(state) * Math.PI * 2;
    const omega = randRange(state, 0.34, 0.62) * (nextRandom(state) < 0.5 ? -1 : 1);
    const pos = {
      x: cx + Math.cos(orbitAngle) * radius,
      y: cy + Math.sin(orbitAngle) * radius,
    };
    const target: TrainingTarget = {
      id: nextId(state, 'target'),
      pos,
      vel: {
        x: -Math.sin(orbitAngle) * radius * omega,
        y: Math.cos(orbitAngle) * radius * omega,
      },
      radius: 30,
      hp: 2,
      maxHp: 2,
      age: 0,
      hitFlash: 0,
      value: 350,
      orbitAngle,
    };
    targetOrbits.set(target, { omega });
    state.targets.push(target);
    return target;
  }

  const playerPos = state.player.pos;
  let pos: Vec2 = { x: w / 2, y: h / 2 };
  for (let attempt = 0; attempt < 8; attempt++) {
    const candidate = {
      x: randRange(state, 140, w - 140),
      y: randRange(state, 120, h - 120),
    };
    pos = candidate;
    if (dist(candidate, playerPos) > 220) break;
  }
  const angle = nextRandom(state) * Math.PI * 2;
  const speed = randRange(state, 90, 155);
  const target: TrainingTarget = {
    id: nextId(state, 'target'),
    pos,
    vel: { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
    radius: 26,
    hp: 1,
    maxHp: 1,
    age: 0,
    hitFlash: 0,
    value: 200,
  };
  state.targets.push(target);
  return target;
}

/** Advance moving/orbiting training targets, bounce them off walls, expire old ones. */
export function updateTrainingTargets(state: GameState, dt: number): void {
  const w = state.arenaWidth;
  const h = state.arenaHeight;
  const cx = w / 2;
  const cy = h / 2;
  const boundX = 80;
  const boundY = 80;
  const live: TrainingTarget[] = [];

  for (const target of state.targets) {
    target.age += dt;
    if (target.hitFlash > 0) target.hitFlash = Math.max(0, target.hitFlash - dt * 4);

    if (target.age > TARGET_MAX_AGE) continue;

    const orbit = targetOrbits.get(target);
    if (orbit) {
      const orbitAngle = (target.orbitAngle ?? 0) + orbit.omega * dt;
      const dx = target.pos.x - cx;
      const dy = target.pos.y - cy;
      const radius = Math.hypot(dx, dy) || 220;
      target.orbitAngle = orbitAngle;
      target.pos.x = cx + Math.cos(orbitAngle) * radius;
      target.pos.y = cy + Math.sin(orbitAngle) * radius;
      target.vel.x = -Math.sin(orbitAngle) * radius * orbit.omega;
      target.vel.y = Math.cos(orbitAngle) * radius * orbit.omega;
      // Keep the orbit safely inside the arena.
      const margin = target.radius + 20;
      target.pos.x = clamp(target.pos.x, margin, w - margin);
      target.pos.y = clamp(target.pos.y, margin, h - margin);
    } else {
      target.pos.x += target.vel.x * dt;
      target.pos.y += target.vel.y * dt;
      if (target.pos.x < boundX) {
        target.pos.x = boundX;
        target.vel.x = Math.abs(target.vel.x);
      } else if (target.pos.x > w - boundX) {
        target.pos.x = w - boundX;
        target.vel.x = -Math.abs(target.vel.x);
      }
      if (target.pos.y < boundY) {
        target.pos.y = boundY;
        target.vel.y = Math.abs(target.vel.y);
      } else if (target.pos.y > h - boundY) {
        target.pos.y = h - boundY;
        target.vel.y = -Math.abs(target.vel.y);
      }
    }

    live.push(target);
  }

  if (live.length !== state.targets.length) {
    state.targets = live;
  }
}

/* ========================================================================== *
 * Wave selection & spawner tick
 * ========================================================================== */

const KIND_ORDER: ProjectileKind[] = ['bolt', 'aoe_ring', 'beam', 'boomerang', 'splitter'];

function pickWeightedKind(
  state: GameState,
  weights: Record<ProjectileKind, number>,
): ProjectileKind {
  let total = 0;
  for (const kind of KIND_ORDER) total += Math.max(0, weights[kind] ?? 0);
  if (total <= 0) return 'bolt';
  let roll = nextRandom(state) * total;
  for (const kind of KIND_ORDER) {
    roll -= Math.max(0, weights[kind] ?? 0);
    if (roll <= 0) return kind;
  }
  return KIND_ORDER[KIND_ORDER.length - 1];
}

/** Spawn one projectile of the requested archetype using the active mode's rules. */
export function spawnProjectileOfKind(
  state: GameState,
  kind: ProjectileKind,
): EnemyProjectile {
  const cfg = getModeSpawnConfig(state.mode);
  switch (kind) {
    case 'bolt': {
      const predictive = nextRandom(state) < cfg.predictiveChance;
      return spawnBolt(state, { predictive, leadMult: cfg.predictiveLeadMult });
    }
    case 'aoe_ring':
      return spawnAoeRing(state);
    case 'beam':
      return spawnBeam(state);
    case 'boomerang':
      return spawnBoomerang(state);
    case 'splitter':
      return spawnSplitter(state);
    default:
      return spawnBolt(state);
  }
}

/**
 * Advance wave timers, spawn mode-appropriate waves, and maintain 2–4 active
 * training targets in Skillshot Dodge mode.
 */
export function updateSpawner(state: GameState, dt: number): void {
  if (state.phase !== 'playing') return;
  const cfg = getModeSpawnConfig(state.mode);
  const diff = getDifficulty(state.difficulty);
  const ramp = Math.max(1, state.difficultyScale);

  state.spawnTimer -= dt;
  if (state.spawnTimer <= 0) {
    const baseCount = randInt(state, cfg.countMin, cfg.countMax);
    const extra = Math.floor(Math.max(0, ramp - 1) * 1.6);
    const count = Math.min(5, baseCount + extra);
    for (let i = 0; i < count; i++) {
      if (state.projectiles.length >= MAX_LIVE_PROJECTILES) break;
      const kind = pickWeightedKind(state, cfg.weights);
      spawnProjectileOfKind(state, kind);
    }
    const interval = Math.max(cfg.minInterval, cfg.baseInterval / (diff.scale * ramp));
    state.spawnTimer += interval;
    if (state.spawnTimer <= 0) state.spawnTimer = interval;
  }

  if (cfg.hasTargets) {
    state.targetSpawnTimer -= dt;
    const needMinimum = state.targets.length < 2;
    if (needMinimum || (state.targets.length < 4 && state.targetSpawnTimer <= 0)) {
      spawnTrainingTarget(state);
      state.targetSpawnTimer = randRange(state, 0.9, 1.7) / diff.scale;
      if (state.targets.length < 2) state.targetSpawnTimer = 0;
    }
    if (state.targetSpawnTimer < 0) state.targetSpawnTimer = 0;
  }
}

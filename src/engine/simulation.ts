/**
 * DodgeTrainer — Deterministic fixed-timestep simulation engine
 * -----------------------------------------------------------------------------
 * 100% pure TypeScript: no DOM, Canvas, React, or browser globals. The engine
 * owns all gameplay rules (movement, `S` Stop, abilities, telegraphed
 * projectiles, collisions, grazes, dodges, S-Jukes, combo/score/APM).
 *
 * Events are never cleared by the tick loop. Consumers call `drainEvents(state)`
 * once per frame after ticking so both command events (emitted in
 * `applyCommand`) and tick events are delivered exactly once.
 */

import type {
  CharacterId,
  DifficultyId,
  EnemyProjectile,
  GameEvent,
  GameModeId,
  GameState,
  InputCommand,
  MoveMarker,
  PlayerSkillshot,
  RunStats,
  TrainingTarget,
  Vec2,
} from '../types/game';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  TICK_DT,
  createEmptyRunStats,
  getCharacter,
  getDifficulty,
  getGameMode,
} from '../types/game';
import {
  clamp,
  clampToArenaPoint,
  dist,
  normalize,
  pointToSegmentDistance,
} from './math';
import {
  getModeSpawnConfig,
  spawnSplitterShards,
  updateSpawner,
  updateTrainingTargets,
} from './spawner';

/* ========================================================================== *
 * Tuning constants
 * ========================================================================== */

const ARENA_MARGIN = 28;
const GRAZE_RADIUS_BONUS = 26;

const Q_COOLDOWN = 0.65;
const W_COOLDOWN = 2.4;
const DASH_COOLDOWN = 3.5;
const BLINK_COOLDOWN = 6.5;
const BLINK_REACT_COOLDOWN_MULT = 0.55;

const Q_SPEED = 920;
const Q_RADIUS = 9;
const Q_MAX_AGE = 1.4;
const Q_CAST_ANIM = 0.22;

const W_SPEED = 760;
const W_RADIUS = 10;
const W_MAX_AGE = 1.1;
const W_CAST_ANIM = 0.28;
const W_FAN_ANGLES = [-0.18, 0, 0.18] as const;

const DASH_DURATION = 0.18;
const DASH_SPEED = 1150;
const DASH_INVULN = 0.2;

const BLINK_RANGE = 240;
const BLINK_INVULN = 0.16;
const BLINK_AFTERIMAGE_SPLITS = [0.2, 0.42, 0.66, 0.9] as const;

const HIT_INVULN = 1.1;
const HIT_FLASH = 0.35;
const HIT_SHAKE = 14;

const GRAZE_SCORE = 60;
const DODGE_SCORE = 40;
const S_JUKE_SCORE = 150;

const APM_WINDOW = 15;
const S_JUKE_RANGE = 420;
const DASH_REACTION_RANGE = 300;
const BLINK_REACTION_RANGE = 220;

const MAX_AFTERIMAGES = 32;
const MAX_MOVE_MARKERS = 64;
const MAX_REACTION_SAMPLES = 120;
const MAX_SUBSTEP = TICK_DT;
const MAX_STEP_SECONDS = 5;

/* ========================================================================== *
 * Per-entity bookkeeping (never stored on the serializable state contract)
 * ========================================================================== */

const projectilesThatHit = new WeakSet<EnemyProjectile>();
const jukeEligible = new WeakSet<EnemyProjectile>();
const shotTargetHits = new WeakMap<PlayerSkillshot, Set<string>>();
const entityCounters = new WeakMap<GameState, number>();

function nextId(state: GameState, prefix: string): string {
  const seq = (entityCounters.get(state) ?? 0) + 1;
  entityCounters.set(state, seq);
  return `${prefix}-${state.tick}-${seq}`;
}

function emit(state: GameState, event: GameEvent): void {
  state.events.push(event);
}

/* ========================================================================== *
 * Creation
 * ========================================================================== */

export function createGameState(
  mode: GameModeId,
  difficulty: DifficultyId,
  characterId: CharacterId,
  seed?: number,
): GameState {
  const modeDef = getGameMode(mode);
  const diffDef = getDifficulty(difficulty);
  const charDef = getCharacter(characterId);
  const spawnCfg = getModeSpawnConfig(modeDef.id);

  const arenaWidth = ARENA_WIDTH;
  const arenaHeight = ARENA_HEIGHT;
  const centerX = arenaWidth / 2;
  const centerY = arenaHeight / 2;

  const cooldownMult = modeDef.id === 'blink-react' ? BLINK_REACT_COOLDOWN_MULT : 1;
  const dashMaxCooldown = DASH_COOLDOWN * cooldownMult;
  const blinkMaxCooldown = BLINK_COOLDOWN * cooldownMult;

  // Explicit seeds keep runs 100% reproducible; omitted seeds get a fresh run seed.
  const rngState = (seed ?? (Date.now() >>> 0)) >>> 0;

  return {
    phase: 'playing',
    mode: modeDef.id,
    difficulty: diffDef.id,
    characterId: charDef.id,
    arenaWidth,
    arenaHeight,
    tick: 0,
    player: {
      pos: { x: centerX, y: centerY },
      vel: { x: 0, y: 0 },
      facingAngle: 0,
      moveTarget: null,
      isMoving: false,
      isStopped: false,
      stopPoseTimer: 0,
      radius: charDef.hitboxRadius,
      grazeRadius: charDef.hitboxRadius + GRAZE_RADIUS_BONUS,
      speed: charDef.baseSpeed,
      hp: 3,
      maxHp: 3,
      invulnTimer: 0,
      hitFlashTimer: 0,
      castAnimTimer: 0,
      castKind: null,
      runPhase: 0,
      dashTimer: 0,
      dashDir: { x: 1, y: 0 },
      dashCooldown: 0,
      dashMaxCooldown,
      blinkCooldown: 0,
      blinkMaxCooldown,
      qCooldown: 0,
      qMaxCooldown: Q_COOLDOWN,
      wCooldown: 0,
      wMaxCooldown: W_COOLDOWN,
      afterimages: [],
    },
    camera: {
      x: centerX,
      y: centerY,
      locked: true,
      shake: 0,
    },
    projectiles: [],
    playerShots: [],
    targets: [],
    moveMarkers: [],
    stats: createEmptyRunStats(),
    spawnTimer: spawnCfg.initialDelay,
    targetSpawnTimer: spawnCfg.hasTargets ? 0.35 : 0,
    difficultyScale: 1,
    events: [],
    rngState,
  };
}

/* ========================================================================== *
 * Commands
 * ========================================================================== */

function aimDirection(player: GameState['player'], worldPos: Vec2): Vec2 {
  const dir = normalize({ x: worldPos.x - player.pos.x, y: worldPos.y - player.pos.y });
  if (dir.x === 0 && dir.y === 0) {
    return { x: Math.cos(player.facingAngle), y: Math.sin(player.facingAngle) };
  }
  return dir;
}

function recordInput(state: GameState): void {
  state.stats.inputTimestamps.push(state.stats.elapsed);
  updateApm(state);
}

function updateApm(state: GameState): void {
  const stats = state.stats;
  const cutoff = stats.elapsed - APM_WINDOW;
  while (stats.inputTimestamps.length > 0 && stats.inputTimestamps[0] < cutoff - 1e-9) {
    stats.inputTimestamps.shift();
  }
  // Rolling 15-second window: 60 / 15 = 4 actions-per-minute per recorded input.
  const apm = stats.inputTimestamps.length * (60 / APM_WINDOW);
  stats.currentApm = apm;
  if (apm > stats.peakApm) stats.peakApm = apm;
}

function addMoveMarker(
  state: GameState,
  kind: MoveMarker['kind'],
  pos: Vec2,
  maxAge: number,
): void {
  state.moveMarkers.push({
    id: nextId(state, 'marker'),
    pos: { x: pos.x, y: pos.y },
    age: 0,
    maxAge,
    kind,
  });
  if (state.moveMarkers.length > MAX_MOVE_MARKERS) {
    state.moveMarkers.splice(0, state.moveMarkers.length - MAX_MOVE_MARKERS);
  }
}

function spawnAfterimage(state: GameState, pos: Vec2, alpha: number): void {
  const player = state.player;
  const color = getCharacter(state.characterId).primaryColor;
  player.afterimages.push({
    pos: { x: pos.x, y: pos.y },
    angle: player.facingAngle,
    alpha,
    color,
  });
  if (player.afterimages.length > MAX_AFTERIMAGES) {
    player.afterimages.splice(0, player.afterimages.length - MAX_AFTERIMAGES);
  }
}

/** Record a reaction sample if a live threat is near the given point. */
function recordReaction(state: GameState, point: Vec2, range: number): void {
  let best: EnemyProjectile | null = null;
  let bestDistance = Infinity;

  for (const proj of state.projectiles) {
    if (projectilesThatHit.has(proj) || proj.dodged) continue;
    if (proj.age >= proj.maxAge) continue;
    let d: number;
    if (proj.kind === 'beam') {
      const length = proj.length ?? 2400;
      const end = {
        x: proj.pos.x + Math.cos(proj.angle) * length,
        y: proj.pos.y + Math.sin(proj.angle) * length,
      };
      const halfWidth = (proj.width ?? proj.radius * 2) / 2;
      d = pointToSegmentDistance(point, proj.pos, end) - halfWidth;
    } else {
      d = dist(point, proj.pos) - proj.radius;
    }
    if (d <= range && d < bestDistance) {
      bestDistance = d;
      best = proj;
    }
  }

  if (!best) return;

  const dangerStart = best.dangerStartTime ?? state.stats.elapsed;
  let reactionMs: number;
  if (state.stats.elapsed >= dangerStart) {
    reactionMs = (state.stats.elapsed - dangerStart) * 1000;
  } else {
    reactionMs = best.age * 1000;
  }
  reactionMs = clamp(Math.round(reactionMs), 90, 2000);
  state.stats.reactionTimesMs.push(reactionMs);
  if (state.stats.reactionTimesMs.length > MAX_REACTION_SAMPLES) {
    state.stats.reactionTimesMs.shift();
  }
}

/**
 * Apply a player command. Emits events onto `state.events` (drained by the
 * consumer, never wiped by `stepSimulation`).
 */
export function applyCommand(state: GameState, cmd: InputCommand): void {
  if (state.phase !== 'playing') return;
  const player = state.player;
  recordInput(state);

  switch (cmd.type) {
    case 'move': {
      const clamped = clampToArenaPoint(
        state.arenaWidth,
        state.arenaHeight,
        cmd.worldPos,
        ARENA_MARGIN,
      );
      player.moveTarget = clamped;
      player.isStopped = false;
      player.stopPoseTimer = 0;
      addMoveMarker(state, 'move', clamped, 0.55);
      emit(state, { type: 'move_click', pos: { ...clamped } });
      break;
    }

    case 'stop': {
      const priorVel = { x: player.vel.x, y: player.vel.y };
      const wasMoving =
        player.isMoving || Math.hypot(priorVel.x, priorVel.y) > 5;

      // Immediate League-style Stop: clear orders and zero all motion.
      player.moveTarget = null;
      player.vel = { x: 0, y: 0 };
      player.isMoving = false;
      player.isStopped = true;
      player.stopPoseTimer = 0.45;
      player.dashTimer = 0;

      addMoveMarker(state, 'stop', player.pos, 0.45);
      emit(state, { type: 'stop_cmd', pos: { ...player.pos } });

      // S-Juke detection: flag predictive shots that were led toward where the
      // moving player *would* have been. They pay out when they whiff.
      if (wasMoving) {
        const leadPoint = {
          x: player.pos.x + priorVel.x * 0.4,
          y: player.pos.y + priorVel.y * 0.4,
        };
        for (const proj of state.projectiles) {
          if (!proj.predictive) continue;
          if (proj.dodged || projectilesThatHit.has(proj)) continue;
          if (dist(proj.pos, player.pos) > S_JUKE_RANGE) continue;
          const travelDir = normalize(proj.vel);
          const toLead = normalize({
            x: leadPoint.x - proj.pos.x,
            y: leadPoint.y - proj.pos.y,
          });
          const heading = travelDir.x * toLead.x + travelDir.y * toLead.y;
          if (heading > 0.35) {
            jukeEligible.add(proj);
          }
        }
      }
      break;
    }

    case 'cast_q': {
      if (player.qCooldown > 0) break;
      const dir = aimDirection(player, cmd.worldPos);
      player.facingAngle = Math.atan2(dir.y, dir.x);
      player.castAnimTimer = Q_CAST_ANIM;
      player.castKind = 'q';
      player.qCooldown = player.qMaxCooldown;
      const color = getCharacter(state.characterId).accentColor;
      state.playerShots.push({
        id: nextId(state, 'shot'),
        kind: 'q_bolt',
        pos: { ...player.pos },
        vel: { x: dir.x * Q_SPEED, y: dir.y * Q_SPEED },
        angle: player.facingAngle,
        radius: Q_RADIUS,
        age: 0,
        maxAge: Q_MAX_AGE,
        color,
        piercing: true,
      });
      state.stats.shotsFired += 1;
      emit(state, {
        type: 'cast_q',
        pos: { ...player.pos },
        angle: player.facingAngle,
        color,
      });
      break;
    }

    case 'cast_w': {
      if (player.wCooldown > 0) break;
      const dir = aimDirection(player, cmd.worldPos);
      const baseAngle = Math.atan2(dir.y, dir.x);
      player.facingAngle = baseAngle;
      player.castAnimTimer = W_CAST_ANIM;
      player.castKind = 'w';
      player.wCooldown = player.wMaxCooldown;
      const color = getCharacter(state.characterId).accentColor;
      for (const offset of W_FAN_ANGLES) {
        const angle = baseAngle + offset;
        state.playerShots.push({
          id: nextId(state, 'shot'),
          kind: 'w_arc',
          pos: { ...player.pos },
          vel: { x: Math.cos(angle) * W_SPEED, y: Math.sin(angle) * W_SPEED },
          angle,
          radius: W_RADIUS,
          age: 0,
          maxAge: W_MAX_AGE,
          color,
          piercing: true,
        });
      }
      state.stats.shotsFired += 3;
      emit(state, {
        type: 'cast_w',
        pos: { ...player.pos },
        angle: baseAngle,
        color,
      });
      break;
    }

    case 'dash': {
      if (player.dashCooldown > 0) break;
      const dir = aimDirection(player, cmd.worldPos);
      player.dashDir = { x: dir.x, y: dir.y };
      player.dashTimer = DASH_DURATION;
      player.dashCooldown = player.dashMaxCooldown;
      player.invulnTimer = Math.max(player.invulnTimer, DASH_INVULN);
      player.moveTarget = null;
      player.isStopped = false;
      player.stopPoseTimer = 0;
      player.facingAngle = Math.atan2(dir.y, dir.x);
      player.castAnimTimer = DASH_DURATION;
      player.castKind = 'dash';
      player.vel = { x: dir.x * DASH_SPEED, y: dir.y * DASH_SPEED };
      player.isMoving = true;

      recordReaction(state, player.pos, DASH_REACTION_RANGE);
      spawnAfterimage(state, player.pos, 0.7);
      addMoveMarker(state, 'dash', player.pos, 0.35);
      emit(state, {
        type: 'dash',
        pos: { ...player.pos },
        angle: player.facingAngle,
      });
      break;
    }

    case 'blink': {
      if (player.blinkCooldown > 0) break;
      const oldPos = { x: player.pos.x, y: player.pos.y };
      const deltaX = cmd.worldPos.x - oldPos.x;
      const deltaY = cmd.worldPos.y - oldPos.y;
      const deltaLen = Math.hypot(deltaX, deltaY);

      let dest: Vec2;
      if (deltaLen <= 1e-6) {
        dest = { ...oldPos };
      } else {
        const teleportStep = Math.min(BLINK_RANGE, deltaLen);
        dest = {
          x: oldPos.x + (deltaX / deltaLen) * teleportStep,
          y: oldPos.y + (deltaY / deltaLen) * teleportStep,
        };
      }
      dest = clampToArenaPoint(state.arenaWidth, state.arenaHeight, dest, ARENA_MARGIN);

      recordReaction(state, oldPos, BLINK_REACTION_RANGE);

      if (deltaLen > 1e-6) {
        player.facingAngle = Math.atan2(deltaY, deltaX);
      }

      // Four spaced afterimages streaking from the old position to the new one.
      for (let i = 0; i < BLINK_AFTERIMAGE_SPLITS.length; i++) {
        const t = BLINK_AFTERIMAGE_SPLITS[i];
        spawnAfterimage(
          state,
          {
            x: oldPos.x + (dest.x - oldPos.x) * t,
            y: oldPos.y + (dest.y - oldPos.y) * t,
          },
          0.62 - i * 0.11,
        );
      }

      player.pos = dest;
      player.vel = { x: 0, y: 0 };
      player.isMoving = false;
      player.moveTarget = null;
      player.isStopped = false;
      player.stopPoseTimer = 0;
      player.dashTimer = 0;
      player.invulnTimer = Math.max(player.invulnTimer, BLINK_INVULN);
      player.blinkCooldown = player.blinkMaxCooldown;
      player.castAnimTimer = 0.2;
      player.castKind = 'blink';

      addMoveMarker(state, 'blink', dest, 0.4);
      emit(state, {
        type: 'blink',
        pos: { x: dest.x, y: dest.y },
        angle: player.facingAngle,
        color: getCharacter(state.characterId).accentColor,
      });
      break;
    }
  }
}

/* ========================================================================== *
 * Fixed-step simulation
 * ========================================================================== */

/**
 * Advance the simulation by `dt` seconds. Internally sub-steps at 60 Hz so
 * frame-rate spikes or headless test calls with larger dt stay accurate.
 */
export function stepSimulation(state: GameState, dt: number): void {
  if (state.phase !== 'playing') return;
  if (!Number.isFinite(dt) || dt <= 0) return;

  let remaining = Math.min(dt, MAX_STEP_SECONDS);
  while (remaining > 1e-9 && state.phase === 'playing') {
    const step = Math.min(remaining, MAX_SUBSTEP);
    stepOnce(state, step);
    remaining -= step;
  }
}

function stepOnce(state: GameState, dt: number): void {
  state.tick += 1;
  state.stats.elapsed += dt;
  updateApm(state);

  // Endless difficulty ramp (capped at +80%).
  state.difficultyScale = 1 + Math.min(0.8, state.stats.elapsed * 0.0085);

  // Decay camera shake at the start of the tick so a hit this tick reads exactly
  // HIT_SHAKE until the next tick begins.
  if (state.camera.shake > 0) {
    state.camera.shake = Math.max(0, state.camera.shake - dt * 42);
  }

  updatePlayer(state, dt);
  updateTrainingTargets(state, dt);
  updatePlayerShots(state, dt);
  updateEnemyProjectiles(state, dt);
  updateSpawner(state, dt);
  updateVisuals(state, dt);
}

function updatePlayer(state: GameState, dt: number): void {
  const p = state.player;

  if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
  if (p.hitFlashTimer > 0) p.hitFlashTimer = Math.max(0, p.hitFlashTimer - dt);
  if (p.stopPoseTimer > 0) p.stopPoseTimer = Math.max(0, p.stopPoseTimer - dt);
  if (p.castAnimTimer > 0) {
    p.castAnimTimer = Math.max(0, p.castAnimTimer - dt);
    if (p.castAnimTimer === 0) p.castKind = null;
  }
  if (p.qCooldown > 0) p.qCooldown = Math.max(0, p.qCooldown - dt);
  if (p.wCooldown > 0) p.wCooldown = Math.max(0, p.wCooldown - dt);
  if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
  if (p.blinkCooldown > 0) p.blinkCooldown = Math.max(0, p.blinkCooldown - dt);

  if (p.dashTimer > 0) {
    // Dash overrides normal pathing: fixed-direction burst.
    p.dashTimer = Math.max(0, p.dashTimer - dt);
    const step = DASH_SPEED * dt;
    p.pos.x += p.dashDir.x * step;
    p.pos.y += p.dashDir.y * step;
    p.vel = { x: p.dashDir.x * DASH_SPEED, y: p.dashDir.y * DASH_SPEED };
    p.isMoving = true;
    p.facingAngle = Math.atan2(p.dashDir.y, p.dashDir.x);
    p.runPhase += dt * 24;
    spawnAfterimage(state, p.pos, 0.7);
    if (p.dashTimer <= 0) {
      p.vel = { x: 0, y: 0 };
      p.isMoving = false;
    }
  } else if (p.moveTarget) {
    const dx = p.moveTarget.x - p.pos.x;
    const dy = p.moveTarget.y - p.pos.y;
    const d = Math.hypot(dx, dy);
    const maxStep = p.speed * dt;
    if (d <= maxStep || d < 1e-6) {
      p.pos.x = p.moveTarget.x;
      p.pos.y = p.moveTarget.y;
      p.moveTarget = null;
      p.vel = { x: 0, y: 0 };
      p.isMoving = false;
    } else {
      const nx = dx / d;
      const ny = dy / d;
      p.pos.x += nx * maxStep;
      p.pos.y += ny * maxStep;
      p.vel = { x: nx * p.speed, y: ny * p.speed };
      p.isMoving = true;
      p.facingAngle = Math.atan2(ny, nx);
      p.runPhase += dt * 12;
    }
  } else {
    p.vel = { x: 0, y: 0 };
    p.isMoving = false;
  }

  const clampedPos = clampToArenaPoint(
    state.arenaWidth,
    state.arenaHeight,
    p.pos,
    ARENA_MARGIN,
  );
  p.pos.x = clampedPos.x;
  p.pos.y = clampedPos.y;
}

function updatePlayerShots(state: GameState, dt: number): void {
  const removedShots = new Set<PlayerSkillshot>();
  const killedTargets = new Set<TrainingTarget>();

  for (const shot of state.playerShots) {
    shot.age += dt;
    shot.pos.x += shot.vel.x * dt;
    shot.pos.y += shot.vel.y * dt;

    if (
      shot.age >= shot.maxAge ||
      shot.pos.x < -120 ||
      shot.pos.x > state.arenaWidth + 120 ||
      shot.pos.y < -120 ||
      shot.pos.y > state.arenaHeight + 120
    ) {
      removedShots.add(shot);
      continue;
    }

    let hits = shotTargetHits.get(shot);
    if (!hits) {
      hits = new Set<string>();
      shotTargetHits.set(shot, hits);
    }

    for (const target of state.targets) {
      if (killedTargets.has(target)) continue;
      if (hits.has(target.id)) continue;
      if (dist(shot.pos, target.pos) > shot.radius + target.radius) continue;

      hits.add(target.id);
      target.hp -= 1;
      target.hitFlash = 1;
      state.stats.shotsHit += 1;
      emit(state, {
        type: 'target_hit',
        pos: { ...target.pos },
        angle: shot.angle,
        color: shot.color,
        value: 1,
      });

      if (target.hp <= 0) {
        killedTargets.add(target);
        const awarded = target.value;
        state.stats.targetsDestroyed += 1;
        state.stats.score += awarded;
        state.stats.combo += 1;
        if (state.stats.combo > state.stats.maxCombo) {
          state.stats.maxCombo = state.stats.combo;
        }
        emit(state, {
          type: 'target_kill',
          pos: { ...target.pos },
          angle: shot.angle,
          color: shot.color,
          value: awarded,
        });
      }

      if (!shot.piercing) {
        removedShots.add(shot);
        break;
      }
    }
  }

  if (removedShots.size > 0) {
    state.playerShots = state.playerShots.filter((s) => !removedShots.has(s));
  }
  if (killedTargets.size > 0) {
    state.targets = state.targets.filter((t) => !killedTargets.has(t));
  }
}

function updateEnemyProjectiles(state: GameState, dt: number): void {
  const diff = getDifficulty(state.difficulty);
  const scoreMult = diff.scoreMultiplier;
  const player = state.player;
  const snapshot = state.projectiles.slice();
  const removed = new Set<EnemyProjectile>();

  for (const proj of snapshot) {
    proj.age += dt;

    // Telegraph -> live transition (and detonation events).
    if (!proj.active && proj.age >= proj.telegraphDuration) {
      proj.active = true;
      if (proj.kind === 'aoe_ring') {
        emit(state, {
          type: 'aoe_detonate',
          pos: { ...proj.pos },
          angle: proj.angle,
          color: proj.color,
          value: proj.radius,
        });
      } else if (proj.kind === 'beam') {
        emit(state, {
          type: 'beam_fire',
          pos: { ...proj.pos },
          angle: proj.angle,
          color: proj.color,
          value: proj.length ?? 2400,
        });
      }
    }

    // Archetype-specific motion / behavior.
    switch (proj.kind) {
      case 'bolt': {
        proj.pos.x += proj.vel.x * dt;
        proj.pos.y += proj.vel.y * dt;
        break;
      }
      case 'aoe_ring':
        break;
      case 'beam':
        break;
      case 'boomerang': {
        if (!proj.returning && proj.age >= proj.maxAge * 0.5) {
          proj.returning = true;
          proj.vel = { x: -proj.vel.x, y: -proj.vel.y };
          proj.angle = Math.atan2(proj.vel.y, proj.vel.x);
        }
        proj.pos.x += proj.vel.x * dt;
        proj.pos.y += proj.vel.y * dt;
        break;
      }
      case 'splitter': {
        proj.pos.x += proj.vel.x * dt;
        proj.pos.y += proj.vel.y * dt;
        if (!proj.hasSplit && proj.age >= proj.maxAge * 0.55) {
          proj.hasSplit = true;
          emit(state, {
            type: 'orb_split',
            pos: { ...proj.pos },
            angle: proj.angle,
            color: proj.color,
            value: 4,
          });
          spawnSplitterShards(state, proj);
        }
        break;
      }
    }

    // Collision & graze (only while live).
    if (proj.active) {
      let d: number;
      let hitDistance: number;
      let grazeDistance: number;
      if (proj.kind === 'beam') {
        const length = proj.length ?? 2400;
        const end = {
          x: proj.pos.x + Math.cos(proj.angle) * length,
          y: proj.pos.y + Math.sin(proj.angle) * length,
        };
        const halfWidth = (proj.width ?? proj.radius * 2) / 2;
        d = pointToSegmentDistance(player.pos, proj.pos, end);
        hitDistance = halfWidth + player.radius;
        grazeDistance = halfWidth + player.grazeRadius;
      } else {
        d = dist(player.pos, proj.pos);
        hitDistance = proj.radius + player.radius;
        grazeDistance = proj.radius + player.grazeRadius;
      }

      if (!projectilesThatHit.has(proj)) {
        if (d <= hitDistance && player.invulnTimer <= 0) {
          projectilesThatHit.add(proj);
          jukeEligible.delete(proj);
          player.hp -= 1;
          player.invulnTimer = HIT_INVULN;
          player.hitFlashTimer = HIT_FLASH;
          state.camera.shake = HIT_SHAKE;
          state.stats.hitsTaken += 1;
          state.stats.combo = 0;
          emit(state, {
            type: 'player_hit',
            pos: { ...player.pos },
            angle: proj.angle,
            color: proj.color,
            value: 1,
          });
          if (player.hp <= 0) {
            player.hp = 0;
            state.phase = 'gameover';
            emit(state, {
              type: 'game_over',
              pos: { ...player.pos },
              value: state.stats.score,
            });
            break;
          }
        } else if (!proj.grazed && d <= grazeDistance) {
          proj.grazed = true;
          state.stats.grazes += 1;
          state.stats.score += GRAZE_SCORE * scoreMult;
          state.stats.combo += 1;
          if (state.stats.combo > state.stats.maxCombo) {
            state.stats.maxCombo = state.stats.combo;
          }
          emit(state, {
            type: 'graze',
            pos: { ...player.pos },
            angle: proj.angle,
            color: proj.color,
            value: GRAZE_SCORE * scoreMult,
          });
        }
      }
    }

    // Expiry / cleanup -> dodge + deferred S-Juke payout.
    if (removed.has(proj)) continue;
    const outOfBounds =
      (proj.kind === 'bolt' || proj.kind === 'boomerang' || proj.kind === 'splitter') &&
      (proj.pos.x < -200 ||
        proj.pos.x > state.arenaWidth + 200 ||
        proj.pos.y < -200 ||
        proj.pos.y > state.arenaHeight + 200);

    if (proj.age >= proj.maxAge || outOfBounds) {
      removed.add(proj);
      if (!proj.dodged) {
        proj.dodged = true;
        if (!projectilesThatHit.has(proj)) {
          state.stats.dodges += 1;
          state.stats.score += DODGE_SCORE * scoreMult;
          if (state.stats.combo > state.stats.maxCombo) {
            state.stats.maxCombo = state.stats.combo;
          }
          if (jukeEligible.has(proj)) {
            jukeEligible.delete(proj);
            state.stats.sJukes += 1;
            state.stats.score += S_JUKE_SCORE;
            state.stats.combo += 1;
            if (state.stats.combo > state.stats.maxCombo) {
              state.stats.maxCombo = state.stats.combo;
            }
            emit(state, {
              type: 's_juke',
              pos: { ...player.pos },
              value: S_JUKE_SCORE,
            });
          }
        }
      }
    }
  }

  if (removed.size > 0) {
    state.projectiles = state.projectiles.filter((p) => !removed.has(p));
  }
}

function updateVisuals(state: GameState, dt: number): void {
  const player = state.player;

  // Move markers age out.
  let markerChanged = false;
  for (const marker of state.moveMarkers) {
    marker.age += dt;
    if (marker.age >= marker.maxAge) markerChanged = true;
  }
  if (markerChanged) {
    state.moveMarkers = state.moveMarkers.filter((m) => m.age < m.maxAge);
  }

  // Afterimages fade.
  let afterimageChanged = false;
  for (const img of player.afterimages) {
    img.alpha -= dt * 2.2;
    if (img.alpha <= 0) afterimageChanged = true;
  }
  if (afterimageChanged) {
    player.afterimages = player.afterimages.filter((img) => img.alpha > 0);
  }

  // Camera eases toward the player.
  const cam = state.camera;
  const follow = 1 - Math.exp(-dt * 12);
  cam.x += (player.pos.x - cam.x) * follow;
  cam.y += (player.pos.y - cam.y) * follow;
}

/* ========================================================================== *
 * Derived run readouts & event draining
 * ========================================================================== */

/** Average recorded reaction time in ms, or null when no samples exist yet. */
export function getAverageReactionMs(stats: RunStats): number | null {
  if (stats.reactionTimesMs.length === 0) return null;
  let sum = 0;
  for (const sample of stats.reactionTimesMs) sum += sample;
  return sum / stats.reactionTimesMs.length;
}

/** Skillshot accuracy as a 0–100 percentage (0 when nothing was fired). */
export function getAccuracyPct(stats: RunStats): number {
  if (stats.shotsFired <= 0) return 0;
  return clamp((stats.shotsHit / stats.shotsFired) * 100, 0, 100);
}

/**
 * Return all pending events and clear `state.events`.
 * Call after ticking/commands and before rendering/audio consumption.
 */
export function drainEvents(state: GameState): GameEvent[] {
  const events = state.events;
  state.events = [];
  return events;
}

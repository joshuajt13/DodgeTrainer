import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  createGameState,
  drainEvents,
  stepSimulation,
  spawnAoeRing,
  spawnBeam,
  spawnBolt,
  spawnBoomerang,
  spawnSplitter,
} from '../src/engine';
import {
  TICK_DT,
  type GameState,
  type TrainingTarget,
} from '../src/types/game';

/**
 * Disable random spawning so each test controls its exact scenario.
 * (The state is still a normal GameState; only the spawn timers are pushed out.)
 */
function quietState(
  mode: Parameters<typeof createGameState>[0] = 'pure-dodge',
  difficulty: Parameters<typeof createGameState>[1] = 'standard',
  seed = 42,
): GameState {
  const state = createGameState(mode, difficulty, 'vexa', seed);
  state.spawnTimer = 1e9;
  state.targetSpawnTimer = 1e9;
  return state;
}

function makeTarget(overrides: Partial<TrainingTarget>): TrainingTarget {
  return {
    id: 'target-test',
    pos: { x: 1300, y: 700 },
    vel: { x: 0, y: 0 },
    radius: 26,
    hp: 1,
    maxHp: 1,
    age: 0,
    hitFlash: 0,
    value: 200,
    ...overrides,
  };
}

describe('determinism & replay', () => {
  it('produces identical state for identical seed and commands after 120 ticks', () => {
    const stateA = createGameState('pure-dodge', 'standard', 'vexa', 1337);
    const stateB = createGameState('pure-dodge', 'standard', 'vexa', 1337);

    for (let tick = 0; tick < 120; tick++) {
      if (tick === 0) {
        for (const s of [stateA, stateB]) {
          applyCommand(s, { type: 'move', worldPos: { x: 1500, y: 820 } });
        }
      }
      if (tick === 28) {
        for (const s of [stateA, stateB]) applyCommand(s, { type: 'stop' });
      }
      if (tick === 45) {
        for (const s of [stateA, stateB]) {
          applyCommand(s, { type: 'move', worldPos: { x: 800, y: 500 } });
        }
      }
      if (tick === 70) {
        for (const s of [stateA, stateB]) {
          applyCommand(s, { type: 'cast_q', worldPos: { x: 1500, y: 500 } });
        }
      }
      if (tick === 90) {
        for (const s of [stateA, stateB]) {
          applyCommand(s, { type: 'cast_w', worldPos: { x: 1500, y: 900 } });
        }
      }

      stepSimulation(stateA, TICK_DT);
      stepSimulation(stateB, TICK_DT);
    }

    expect(stateA.tick).toBe(120);
    expect(stateA.tick).toBe(stateB.tick);
    expect(stateA.player.pos).toEqual(stateB.player.pos);
    expect(stateA.stats.score).toBe(stateB.stats.score);
    expect(stateA.projectiles.length).toBe(stateB.projectiles.length);
    expect(stateA.projectiles.length).toBeGreaterThan(0);
    expect(stateA.playerShots.length).toBe(stateB.playerShots.length);
    expect(stateA.rngState).toBe(stateB.rngState);
    expect(stateA.stats).toEqual(stateB.stats);
  });
});

describe('right-click move', () => {
  it('sets moveTarget, emits move_click, adds a move marker, moves, and stops on arrival', () => {
    const state = quietState();
    const startX = state.player.pos.x;
    const startY = state.player.pos.y;
    const destination = { x: startX + 200, y: startY };

    applyCommand(state, { type: 'move', worldPos: destination });

    expect(state.player.moveTarget).toEqual(destination);
    expect(state.player.isStopped).toBe(false);

    const events = drainEvents(state);
    expect(events.some((e) => e.type === 'move_click')).toBe(true);

    const moveMarker = state.moveMarkers.find((m) => m.kind === 'move');
    expect(moveMarker).toBeDefined();
    expect(moveMarker?.pos).toEqual(destination);

    // Step a little: player should be moving toward the destination.
    stepSimulation(state, 0.2);
    expect(state.player.pos.x).toBeGreaterThan(startX);
    expect(state.player.pos.x).toBeLessThan(destination.x);
    expect(state.player.pos.y).toBeCloseTo(startY, 5);
    expect(state.player.isMoving).toBe(true);
    expect(state.player.moveTarget).toEqual(destination);
    expect(state.player.vel.x).toBeGreaterThan(0);

    // Step enough to finish the path: stops cleanly on arrival.
    stepSimulation(state, 1.0);
    expect(state.player.pos.x).toBeCloseTo(destination.x, 5);
    expect(state.player.pos.y).toBeCloseTo(destination.y, 5);
    expect(state.player.moveTarget).toBeNull();
    expect(state.player.isMoving).toBe(false);
    expect(state.player.vel).toEqual({ x: 0, y: 0 });
  });

  it('clamps move targets inside the arena margin', () => {
    const state = quietState();
    applyCommand(state, { type: 'move', worldPos: { x: -500, y: -500 } });
    expect(state.player.moveTarget).toEqual({ x: 28, y: 28 });
  });
});

describe('S key immediate stop', () => {
  it('immediately zeroes motion, clears orders, emits stop_cmd, adds stop marker, and stays put', () => {
    const state = quietState();
    const start = { ...state.player.pos };
    applyCommand(state, { type: 'move', worldPos: { x: start.x + 600, y: start.y } });
    stepSimulation(state, 0.15);
    drainEvents(state);

    expect(state.player.vel.x !== 0 || state.player.vel.y !== 0).toBe(true);
    expect(state.player.isMoving).toBe(true);

    applyCommand(state, { type: 'stop' });

    expect(state.player.vel).toEqual({ x: 0, y: 0 });
    expect(state.player.moveTarget).toBeNull();
    expect(state.player.isMoving).toBe(false);
    expect(state.player.isStopped).toBe(true);
    expect(state.player.stopPoseTimer).toBeGreaterThan(0);
    expect(state.moveMarkers.some((m) => m.kind === 'stop')).toBe(true);

    const stopEvents = drainEvents(state);
    expect(stopEvents.some((e) => e.type === 'stop_cmd')).toBe(true);

    const stoppedPos = { ...state.player.pos };
    stepSimulation(state, 0.5);
    expect(state.player.pos).toEqual(stoppedPos);
    expect(state.player.isMoving).toBe(false);
    expect(state.player.vel).toEqual({ x: 0, y: 0 });
    expect(state.player.moveTarget).toBeNull();
  });
});

describe('S-Juke mastery', () => {
  it('awards stats.sJukes, bonus score, and an s_juke event when a predictive bolt whiffs after stopping', () => {
    const state = quietState('s-juke', 'standard', 7);
    const start = { ...state.player.pos };
    applyCommand(state, { type: 'move', worldPos: { x: start.x + 500, y: start.y } });
    stepSimulation(state, 0.25);
    expect(state.player.vel.x).toBeGreaterThan(0);

    const pos = state.player.pos;
    // Spawn a predictive bolt from below-left so its lead line misses the
    // stationary player once Stop cancels the movement order.
    const bolt = spawnBolt(state, {
      origin: { x: pos.x - 260, y: pos.y + 140 },
      predictive: true,
      leadMult: 1,
      speed: 420,
      radius: 8,
      telegraphDuration: 0.05,
      maxAge: 1.5,
    });
    expect(bolt.predictive).toBe(true);
    drainEvents(state);

    applyCommand(state, { type: 'stop' });
    expect(state.player.vel).toEqual({ x: 0, y: 0 });

    stepSimulation(state, 1.7);

    expect(state.projectiles.find((p) => p.id === bolt.id)).toBeUndefined();
    expect(state.stats.sJukes).toBe(1);
    expect(state.stats.score).toBeGreaterThanOrEqual(150 + 40);
    expect(drainEvents(state).some((e) => e.type === 's_juke')).toBe(true);
    expect(state.player.hp).toBe(3);
  });
});

describe('Q & W skillshots and training targets', () => {
  it('respects Q/W cooldowns, increments shotsFired, and emits cast events', () => {
    const state = quietState('skillshot-dodge');

    applyCommand(state, { type: 'cast_q', worldPos: { x: 1500, y: 700 } });
    expect(state.stats.shotsFired).toBe(1);
    expect(state.player.qCooldown).toBeGreaterThan(0);
    expect(state.playerShots.length).toBe(1);
    expect(drainEvents(state).some((e) => e.type === 'cast_q')).toBe(true);

    // On cooldown: ignored.
    applyCommand(state, { type: 'cast_q', worldPos: { x: 1500, y: 700 } });
    expect(state.stats.shotsFired).toBe(1);
    expect(state.playerShots.length).toBe(1);

    // After cooldown elapses, Q fires again.
    stepSimulation(state, 0.7);
    expect(state.player.qCooldown).toBe(0);
    applyCommand(state, { type: 'cast_q', worldPos: { x: 1500, y: 700 } });
    expect(state.stats.shotsFired).toBe(2);

    applyCommand(state, { type: 'cast_w', worldPos: { x: 1500, y: 700 } });
    expect(state.stats.shotsFired).toBe(5); // Q x2 + W x3
    expect(state.player.wCooldown).toBeGreaterThan(0);
    expect(state.playerShots.length).toBe(5);
    expect(drainEvents(state).some((e) => e.type === 'cast_w')).toBe(true);

    // W on cooldown is ignored.
    applyCommand(state, { type: 'cast_w', worldPos: { x: 1500, y: 700 } });
    expect(state.stats.shotsFired).toBe(5);

    stepSimulation(state, 2.5);
    expect(state.player.wCooldown).toBe(0);
    applyCommand(state, { type: 'cast_w', worldPos: { x: 1500, y: 700 } });
    expect(state.stats.shotsFired).toBe(8);
  });

  it('Q kills a training target and updates shotsHit, targetsDestroyed, score, and events', () => {
    const state = quietState('skillshot-dodge');
    const target = makeTarget({
      pos: { x: state.player.pos.x + 130, y: state.player.pos.y },
      value: 250,
    });
    state.targets.push(target);

    applyCommand(state, { type: 'cast_q', worldPos: target.pos });
    stepSimulation(state, 0.25);

    expect(state.targets.find((t) => t.id === target.id)).toBeUndefined();
    expect(state.stats.shotsHit).toBe(1);
    expect(state.stats.targetsDestroyed).toBe(1);
    expect(state.stats.score).toBe(250);
    const types = drainEvents(state).map((e) => e.type);
    expect(types).toContain('target_hit');
    expect(types).toContain('target_kill');
  });

  it('W fan kills a training target and increments stats', () => {
    const state = quietState('skillshot-dodge');
    const target = makeTarget({
      pos: { x: state.player.pos.x + 120, y: state.player.pos.y },
      value: 200,
    });
    state.targets.push(target);

    applyCommand(state, { type: 'cast_w', worldPos: target.pos });
    stepSimulation(state, 0.25);

    expect(state.targets.find((t) => t.id === target.id)).toBeUndefined();
    expect(state.stats.shotsHit).toBeGreaterThanOrEqual(1);
    expect(state.stats.targetsDestroyed).toBe(1);
    expect(state.stats.score).toBe(200);
    expect(drainEvents(state).some((e) => e.type === 'target_kill')).toBe(true);
  });
});

describe('Dash (D) & Blink (F)', () => {
  it('Dash grants temporary invulnerability, moves along dashDir, and enforces cooldown', () => {
    const state = quietState();
    const start = { ...state.player.pos };

    applyCommand(state, { type: 'dash', worldPos: { x: start.x + 100, y: start.y } });

    expect(state.player.dashTimer).toBeGreaterThan(0);
    expect(state.player.invulnTimer).toBeGreaterThan(0);
    expect(state.player.dashDir.x).toBeCloseTo(1, 5);
    expect(state.player.dashDir.y).toBeCloseTo(0, 5);
    expect(state.player.dashCooldown).toBeGreaterThan(0);
    expect(state.moveMarkers.some((m) => m.kind === 'dash')).toBe(true);
    expect(drainEvents(state).some((e) => e.type === 'dash')).toBe(true);

    const cooldownAfterCast = state.player.dashCooldown;
    applyCommand(state, { type: 'dash', worldPos: { x: start.x, y: start.y } });
    expect(state.player.dashCooldown).toBe(cooldownAfterCast); // second cast blocked

    stepSimulation(state, 0.1);
    expect(state.player.pos.x).toBeGreaterThan(start.x + 90);
    expect(state.player.invulnTimer).toBeGreaterThan(0);

    // While still invulnerable, an overlapping live bolt must not deal damage.
    spawnBolt(state, {
      origin: { ...state.player.pos },
      angle: 0,
      speed: 0,
      radius: 100,
      telegraphDuration: 0,
      maxAge: 5,
    });
    stepSimulation(state, TICK_DT);
    expect(state.player.hp).toBe(3);

    // Dash finishes and clears motion.
    stepSimulation(state, 0.25);
    expect(state.player.dashTimer).toBe(0);
    expect(state.player.vel).toEqual({ x: 0, y: 0 });
  });

  it('Blink teleports up to 240u, spawns 4 afterimages, emits blink, and enforces cooldown', () => {
    const state = quietState();
    const start = { ...state.player.pos };

    applyCommand(state, { type: 'blink', worldPos: { x: start.x + 1000, y: start.y } });

    expect(state.player.pos.x).toBeCloseTo(start.x + 240, 5);
    expect(state.player.pos.y).toBeCloseTo(start.y, 5);
    expect(state.player.afterimages.length).toBe(4);
    expect(state.player.blinkCooldown).toBeGreaterThan(0);
    expect(state.moveMarkers.some((m) => m.kind === 'blink')).toBe(true);
    const events = drainEvents(state);
    expect(events.some((e) => e.type === 'blink')).toBe(true);

    const dest = { ...state.player.pos };
    applyCommand(state, { type: 'blink', worldPos: { x: start.x, y: start.y } });
    expect(state.player.pos).toEqual(dest); // cooldown blocks second blink
    expect(state.player.afterimages.length).toBe(4);
  });

  it('Blink clamps destination inside arena bounds', () => {
    const state = quietState();
    state.player.pos = { x: state.arenaWidth - 60, y: 700 };
    applyCommand(state, { type: 'blink', worldPos: { x: 99999, y: 700 } });
    expect(state.player.pos.x).toBe(state.arenaWidth - 28);
    expect(state.player.pos.y).toBe(700);
  });
});

describe('all 5 projectile archetypes', () => {
  it('bolt moves along its velocity and activates after telegraph', () => {
    const state = quietState();
    const bolt = spawnBolt(state, {
      origin: { x: 400, y: 400 },
      angle: 0,
      speed: 300,
      radius: 12,
      telegraphDuration: 0.1,
      maxAge: 2,
    });

    expect(bolt.kind).toBe('bolt');
    expect(bolt.active).toBe(false);
    expect(bolt.vel).toEqual({ x: 300, y: 0 });

    stepSimulation(state, 0.05);
    expect(bolt.pos.x).toBeGreaterThan(400);
    expect(bolt.pos.x).toBeCloseTo(415, 1);
    expect(bolt.active).toBe(false);

    stepSimulation(state, 0.1);
    expect(bolt.active).toBe(true);
    expect(bolt.pos.x).toBeGreaterThan(430);
  });

  it('aoe_ring telegraphs, activates with aoe_detonate, then expires', () => {
    const state = quietState();
    const ring = spawnAoeRing(state, {
      pos: { x: 300, y: 300 },
      radius: 80,
      telegraphDuration: 0.1,
      activeDuration: 0.2,
    });

    expect(ring.kind).toBe('aoe_ring');
    expect(ring.active).toBe(false);
    expect(ring.pos).toEqual({ x: 300, y: 300 });

    stepSimulation(state, 0.05);
    expect(ring.pos).toEqual({ x: 300, y: 300 });
    expect(ring.active).toBe(false);
    expect(drainEvents(state).some((e) => e.type === 'aoe_detonate')).toBe(false);

    stepSimulation(state, 0.07);
    expect(ring.active).toBe(true);
    const events = drainEvents(state);
    const detonate = events.find((e) => e.type === 'aoe_detonate');
    expect(detonate).toBeDefined();
    expect(detonate?.value).toBe(80);

    stepSimulation(state, 0.25);
    expect(state.projectiles.find((p) => p.id === ring.id)).toBeUndefined();
  });

  it('beam fires after telegraph and collides as a segment', () => {
    const state = quietState();
    const beam = spawnBeam(state, {
      origin: { x: 200, y: state.player.pos.y },
      angle: 0,
      width: 60,
      length: 2400,
      telegraphDuration: 0.1,
      activeDuration: 0.3,
    });

    expect(beam.kind).toBe('beam');
    expect(beam.active).toBe(false);

    stepSimulation(state, 0.05);
    expect(state.player.hp).toBe(3);
    expect(beam.active).toBe(false);

    stepSimulation(state, 0.07);
    expect(beam.active).toBe(true);
    expect(state.player.hp).toBe(2);
    expect(state.player.invulnTimer).toBeGreaterThan(0);
    const events = drainEvents(state).map((e) => e.type);
    expect(events).toContain('beam_fire');
    expect(events).toContain('player_hit');
  });

  it('beam segment miss does not damage the player', () => {
    const state = quietState();
    spawnBeam(state, {
      origin: { x: 200, y: state.player.pos.y + 120 },
      angle: 0,
      width: 60,
      length: 2400,
      telegraphDuration: 0.05,
      activeDuration: 0.3,
    });
    stepSimulation(state, 0.12);
    expect(state.player.hp).toBe(3);
    expect(drainEvents(state).some((e) => e.type === 'player_hit')).toBe(false);
  });

  it('boomerang flies outward then reverses to returning: true', () => {
    const state = quietState();
    const boomerang = spawnBoomerang(state, {
      origin: { x: 400, y: 400 },
      angle: 0,
      speed: 300,
      radius: 16,
      telegraphDuration: 0.1,
      maxAge: 2,
    });

    expect(boomerang.kind).toBe('boomerang');
    expect(boomerang.returning).toBe(false);

    stepSimulation(state, 0.4);
    expect(boomerang.returning).toBe(false);
    expect(boomerang.pos.x).toBeGreaterThan(400);
    expect(boomerang.vel.x).toBeGreaterThan(0);

    stepSimulation(state, 0.7); // total 1.1s > 50% of maxAge
    expect(boomerang.returning).toBe(true);
    expect(boomerang.vel.x).toBeLessThan(0);
    expect(Math.cos(boomerang.angle)).toBeCloseTo(-1, 5);
    expect(Math.sin(boomerang.angle)).toBeCloseTo(0, 5);
  });

  it('splitter bursts into 4 radial shards and emits orb_split', () => {
    const state = quietState();
    const splitter = spawnSplitter(state, {
      origin: { x: 250, y: 250 },
      angle: 0,
      speed: 200,
      radius: 22,
      telegraphDuration: 0.1,
      maxAge: 2,
    });

    expect(splitter.kind).toBe('splitter');
    expect(splitter.hasSplit).toBe(false);
    expect(state.projectiles.length).toBe(1);

    stepSimulation(state, 0.5);
    expect(splitter.hasSplit).toBe(false);
    expect(state.projectiles.length).toBe(1);

    stepSimulation(state, 0.7); // total 1.2s > 55% of maxAge
    expect(splitter.hasSplit).toBe(true);
    const events = drainEvents(state);
    const splitEvent = events.find((e) => e.type === 'orb_split');
    expect(splitEvent).toBeDefined();
    expect(splitEvent?.value).toBe(4);

    const shards = state.projectiles.filter((p) => p.id !== splitter.id);
    expect(shards.length).toBe(4);
    expect(shards.every((p) => p.kind === 'bolt')).toBe(true);
    expect(shards.every((p) => p.radius === 9)).toBe(true);
    expect(state.projectiles.length).toBe(5);

    // Four radial shards should be spaced by 90 degrees.
    const angles = shards.map((p) => p.angle).sort((a, b) => a - b);
    const diffs: number[] = [];
    for (let i = 1; i < angles.length; i++) diffs.push(angles[i] - angles[i - 1]);
    for (const d of diffs) expect(d).toBeCloseTo(Math.PI / 2, 4);
  });
});

describe('graze, dodge, hit, and game over', () => {
  it('triggers graze once per projectile without dealing damage', () => {
    const state = quietState();
    const player = state.player.pos;
    const bolt = spawnBolt(state, {
      origin: { x: player.x + 40, y: player.y }, // between hit (24) and graze (50)
      angle: 0,
      speed: 0,
      radius: 11,
      telegraphDuration: 0,
      maxAge: 5,
    });

    stepSimulation(state, TICK_DT);
    expect(state.player.hp).toBe(3);
    expect(state.stats.grazes).toBe(1);
    expect(state.stats.score).toBe(60);
    expect(bolt.grazed).toBe(true);
    expect(drainEvents(state).filter((e) => e.type === 'graze').length).toBe(1);

    // Another tick with the same projectile must not graze again.
    stepSimulation(state, TICK_DT);
    expect(state.stats.grazes).toBe(1);
    expect(drainEvents(state).filter((e) => e.type === 'graze').length).toBe(0);
  });

  it('increments dodges when a projectile expires without hitting', () => {
    const state = quietState();
    const bolt = spawnBolt(state, {
      origin: { x: 400, y: 400 },
      angle: 0,
      speed: 200,
      radius: 10,
      telegraphDuration: 0.05,
      maxAge: 0.5,
    });

    stepSimulation(state, 0.55);
    expect(state.projectiles.find((p) => p.id === bolt.id)).toBeUndefined();
    expect(state.stats.dodges).toBe(1);
    expect(state.stats.score).toBe(40);
    expect(state.player.hp).toBe(3);
  });

  it('direct hit decrements hp, grants invulnTimer, emits player_hit; 0 HP triggers game_over', () => {
    const state = quietState();
    spawnBolt(state, {
      origin: { ...state.player.pos },
      angle: 0,
      speed: 0,
      radius: 11,
      telegraphDuration: 0,
      maxAge: 5,
    });

    stepSimulation(state, TICK_DT);
    expect(state.player.hp).toBe(2);
    expect(state.player.invulnTimer).toBeGreaterThan(0);
    expect(state.player.hitFlashTimer).toBeGreaterThan(0);
    expect(state.stats.hitsTaken).toBe(1);
    expect(state.camera.shake).toBe(14);
    expect(drainEvents(state).some((e) => e.type === 'player_hit')).toBe(true);

    // A second overlapping bolt during i-frames does not reduce HP again.
    spawnBolt(state, {
      origin: { ...state.player.pos },
      angle: 0,
      speed: 0,
      radius: 11,
      telegraphDuration: 0,
      maxAge: 5,
    });
    stepSimulation(state, TICK_DT);
    expect(state.player.hp).toBe(2);
    expect(state.stats.hitsTaken).toBe(1);

    // Drop to 1 HP and take a lethal hit after i-frames are irrelevant.
    const lethal = quietState();
    lethal.player.hp = 1;
    spawnBolt(lethal, {
      origin: { ...lethal.player.pos },
      angle: 0,
      speed: 0,
      radius: 11,
      telegraphDuration: 0,
      maxAge: 5,
    });
    stepSimulation(lethal, TICK_DT);
    expect(lethal.player.hp).toBe(0);
    expect(lethal.phase).toBe('gameover');
    expect(drainEvents(lethal).some((e) => e.type === 'game_over')).toBe(true);
  });
});

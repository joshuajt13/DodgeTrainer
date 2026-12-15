/**
 * DodgeTrainer — Simulation engine public API
 * -----------------------------------------------------------------------------
 * Pure TypeScript. Import everything from `src/engine` (never DOM/Canvas/React).
 */

export {
  createGameState,
  applyCommand,
  stepSimulation,
  drainEvents,
  getAverageReactionMs,
  getAccuracyPct,
} from './simulation';

export {
  clamp,
  dist,
  distSq,
  normalize,
  dot,
  vecFromAngle,
  pointToSegmentDistance,
  clampToArenaPoint,
  nextRandom,
  randRange,
  randInt,
} from './math';

export {
  PROJECTILE_COLORS,
  MODE_SPAWN_CONFIGS,
  getModeSpawnConfig,
  updateSpawner,
  spawnBolt,
  spawnAoeRing,
  spawnBeam,
  spawnBoomerang,
  spawnSplitter,
  spawnSplitterShards,
  spawnTrainingTarget,
  spawnProjectileOfKind,
  updateTrainingTargets,
} from './spawner';

export type {
  ModeSpawnConfig,
  BoltSpawnOptions,
  AoeRingSpawnOptions,
  BeamSpawnOptions,
  BoomerangSpawnOptions,
  SplitterSpawnOptions,
  TrainingTargetKind,
} from './spawner';

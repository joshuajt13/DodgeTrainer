/**
 * DodgeTrainer — Shared Contract
 * -----------------------------------------------------------------------------
 * Single source of truth for types, data tables, and tuning constants shared by
 * the simulation engine, input layer, renderer/characters, VFX, audio, UI,
 * persistence, and tests.
 *
 * Keep this file dependency-free (no React, no DOM, no engine imports) so it
 * can be imported from anywhere including headless Vitest runs.
 */

/* ========================================================================== *
 * Geometry & fundamentals
 * ========================================================================== */

export interface Vec2 {
  x: number;
  y: number;
}

/** Fixed simulation step (seconds). The engine ticks at 60 Hz. */
export const TICK_RATE = 60;
export const TICK_DT = 1 / TICK_RATE;

/** Default arena dimensions in world units (pixels at 1x camera zoom). */
export const ARENA_WIDTH = 2200;
export const ARENA_HEIGHT = 1400;

/* ========================================================================== *
 * Characters
 * ========================================================================== */

export type CharacterId = 'vexa' | 'solaris' | 'kairo' | 'aegis9';

export interface CharacterDef {
  id: CharacterId;
  name: string;
  title: string;
  archetype: string;
  /** Main body / trail color (hex). */
  primaryColor: string;
  /** Secondary body shade (hex). */
  secondaryColor: string;
  /** Highlight / glow accent (hex). */
  accentColor: string;
  /** Base movement speed in world units per second. */
  baseSpeed: number;
  /** Collision hitbox radius in world units. */
  hitboxRadius: number;
  description: string;
}

export const CHARACTER_ROSTER: CharacterDef[] = [
  {
    id: 'vexa',
    name: 'Vexa',
    title: 'Vector Trickster',
    archetype: 'Skirmisher',
    primaryColor: '#38f2d0',
    secondaryColor: '#0f766e',
    accentColor: '#b6fff2',
    baseSpeed: 345,
    hitboxRadius: 13,
    description: 'A nimble skirmisher with crisp direction changes and a long, readable trail.',
  },
  {
    id: 'solaris',
    name: 'Solaris',
    title: 'Dawn Marksman',
    archetype: 'Sharpshooter',
    primaryColor: '#ffb347',
    secondaryColor: '#b45309',
    accentColor: '#fff1c9',
    baseSpeed: 320,
    hitboxRadius: 14,
    description: 'A steady marksman who trades a little speed for confident, high-value shots.',
  },
  {
    id: 'kairo',
    name: 'Kairo',
    title: 'Phase Duelist',
    archetype: 'Assassin',
    primaryColor: '#c084fc',
    secondaryColor: '#6d28d9',
    accentColor: '#f0d9ff',
    baseSpeed: 360,
    hitboxRadius: 12,
    description: 'A glass-cannon duelist built for blink reads, tight jukes, and fast re-engages.',
  },
  {
    id: 'aegis9',
    name: 'Aegis-9',
    title: 'Bulwark Automaton',
    archetype: 'Guardian',
    primaryColor: '#7dd3fc',
    secondaryColor: '#0369a1',
    accentColor: '#e0f2fe',
    baseSpeed: 300,
    hitboxRadius: 16,
    description: 'A heavy frame with a wider hitbox and forgiving stopping power for new players.',
  },
];

export const DEFAULT_CHARACTER_ID: CharacterId = 'vexa';

export function getCharacter(id: CharacterId): CharacterDef {
  return CHARACTER_ROSTER.find((c) => c.id === id) ?? CHARACTER_ROSTER[0];
}

/* ========================================================================== *
 * Game modes
 * ========================================================================== */

export type GameModeId = 'skillshot-dodge' | 'pure-dodge' | 's-juke' | 'blink-react' | 'barrage';

export interface GameModeDef {
  id: GameModeId;
  name: string;
  subtitle: string;
  description: string;
  /** Whether the mode spawns destructible training targets. */
  hasTargets: boolean;
  accentColor: string;
}

export const GAME_MODES: GameModeDef[] = [
  {
    id: 'skillshot-dodge',
    name: 'Skillshot Dodge',
    subtitle: 'Read, weave, counter-fire',
    description:
      'Dodge telegraphed projectiles while firing back at drifting training targets. The core loop.',
    hasTargets: true,
    accentColor: '#38f2d0',
  },
  {
    id: 'pure-dodge',
    name: 'Pure Dodge',
    subtitle: 'Survive the storm',
    description:
      'No targets, no distractions. Endless escalating patterns with a focus on clean movement.',
    hasTargets: false,
    accentColor: '#f472b6',
  },
  {
    id: 's-juke',
    name: 'S-Juke Reflex',
    subtitle: 'Stop dead. Break the lock.',
    description:
      'Enemies lead your movement. Tap Stop at the last moment to make predictive shots whiff.',
    hasTargets: false,
    accentColor: '#facc15',
  },
  {
    id: 'blink-react',
    name: 'Blink React',
    subtitle: 'Teleport through danger',
    description:
      'Fast, close-range bursts tuned for instant Blink reactions and tight invulnerability reads.',
    hasTargets: false,
    accentColor: '#a78bfa',
  },
  {
    id: 'barrage',
    name: 'Barrage',
    subtitle: 'Endless overlapping patterns',
    description:
      'A dense bullet-hell gauntlet mixing rings, beams, splitters, and returning boomerangs.',
    hasTargets: false,
    accentColor: '#fb7185',
  },
];

export const DEFAULT_GAME_MODE: GameModeId = 'skillshot-dodge';

export function getGameMode(id: GameModeId): GameModeDef {
  return GAME_MODES.find((m) => m.id === id) ?? GAME_MODES[0];
}

/* ========================================================================== *
 * Difficulty
 * ========================================================================== */

export type DifficultyId = 'chill' | 'standard' | 'intense' | 'apex';

export interface DifficultyDef {
  id: DifficultyId;
  name: string;
  description: string;
  /** Multiplier applied to spawn rate and projectile speed. */
  scale: number;
  /** Score multiplier for leaderboards. */
  scoreMultiplier: number;
  accentColor: string;
}

export const DIFFICULTIES: DifficultyDef[] = [
  {
    id: 'chill',
    name: 'Chill',
    description: 'Wide telegraphs and generous gaps. Learn the controls.',
    scale: 0.78,
    scoreMultiplier: 0.8,
    accentColor: '#34d399',
  },
  {
    id: 'standard',
    name: 'Standard',
    description: 'The tuned baseline experience.',
    scale: 1,
    scoreMultiplier: 1,
    accentColor: '#38f2d0',
  },
  {
    id: 'intense',
    name: 'Intense',
    description: 'Faster patterns, tighter windows, smarter leads.',
    scale: 1.28,
    scoreMultiplier: 1.35,
    accentColor: '#fb923c',
  },
  {
    id: 'apex',
    name: 'Apex',
    description: 'Maximum pressure for players chasing Astral rank.',
    scale: 1.6,
    scoreMultiplier: 1.75,
    accentColor: '#fb7185',
  },
];

export const DEFAULT_DIFFICULTY: DifficultyId = 'standard';

export function getDifficulty(id: DifficultyId): DifficultyDef {
  return DIFFICULTIES.find((d) => d.id === id) ?? DIFFICULTIES[1];
}

/* ========================================================================== *
 * Rank tiers
 * ========================================================================== */

export interface RankTier {
  name: string;
  minScore: number;
  color: string;
}

export const RANK_TIERS: RankTier[] = [
  { name: 'Spark', minScore: 0, color: '#94a3b8' },
  { name: 'Pulse', minScore: 1500, color: '#38bdf8' },
  { name: 'Surge', minScore: 4000, color: '#34d399' },
  { name: 'Prism', minScore: 8000, color: '#c084fc' },
  { name: 'Apex', minScore: 14000, color: '#fb923c' },
  { name: 'Astral', minScore: 22000, color: '#facc15' },
];

/** Returns the highest rank tier unlocked by the given score. */
export function getRankForScore(score: number): RankTier {
  let tier = RANK_TIERS[0];
  for (const candidate of RANK_TIERS) {
    if (score >= candidate.minScore) tier = candidate;
    else break;
  }
  return tier;
}

/* ========================================================================== *
 * Settings
 * ========================================================================== */

/**
 * Keybind values are DOM `KeyboardEvent.code` strings (physical keys),
 * e.g. 'KeyS', 'KeyQ', 'KeyW', 'KeyD', 'KeyF', 'Space', 'KeyY', 'KeyR'.
 */
export interface Keybinds {
  stop: string;
  skillQ: string;
  skillW: string;
  dash: string;
  blink: string;
  centerCamera: string;
  toggleCameraLock: string;
  quickRestart: string;
}

export const DEFAULT_KEYBINDS: Keybinds = {
  stop: 'KeyS',
  skillQ: 'KeyQ',
  skillW: 'KeyW',
  dash: 'KeyD',
  blink: 'KeyF',
  centerCamera: 'Space',
  toggleCameraLock: 'KeyY',
  quickRestart: 'KeyR',
};

export interface MouseSettings {
  /** Cursor reticle scale multiplier (0.5 – 2.0). */
  cursorScale: number;
  /** Pointer movement sensitivity multiplier (0.2 – 2.5). */
  mouseSpeed: number;
  /** Edge-pan / unlocked camera speed multiplier (0.2 – 2.0). */
  cameraMoveSpeed: number;
  cameraLocked: boolean;
  usePointerLock: boolean;
  clickDragMove: boolean;
  showHitboxes: boolean;
  showRangeIndicators: boolean;
  /** 0 – 1. */
  sfxVolume: number;
  sfxMuted: boolean;
  keybinds: Keybinds;
}

export const DEFAULT_MOUSE_SETTINGS: MouseSettings = {
  cursorScale: 1,
  mouseSpeed: 1,
  cameraMoveSpeed: 1,
  cameraLocked: false,
  usePointerLock: false,
  clickDragMove: true,
  showHitboxes: false,
  showRangeIndicators: true,
  sfxVolume: 0.7,
  sfxMuted: false,
  keybinds: { ...DEFAULT_KEYBINDS },
};

/** Clamp ranges for settings sliders; shared by UI + persistence sanitizers. */
export const SETTING_LIMITS = {
  cursorScale: { min: 0.5, max: 2, step: 0.05 },
  mouseSpeed: { min: 0.2, max: 2.5, step: 0.05 },
  cameraMoveSpeed: { min: 0.2, max: 2, step: 0.05 },
  sfxVolume: { min: 0, max: 1, step: 0.05 },
} as const;

/* ========================================================================== *
 * Simulation entities
 * ========================================================================== */

export type ProjectileKind = 'bolt' | 'aoe_ring' | 'beam' | 'boomerang' | 'splitter';

export interface EnemyProjectile {
  id: string;
  kind: ProjectileKind;
  pos: Vec2;
  vel: Vec2;
  /** Spawn point, used for beam origins and AoE ring centers. */
  origin: Vec2;
  /** Collision radius for bolts/splitters/rings; visual thickness hint otherwise. */
  radius: number;
  /** Beam length in world units (beam only). */
  length?: number;
  /** Beam / trail width (beam / boomerang). */
  width?: number;
  /** Direction of travel or beam aim, in radians. */
  angle: number;
  /** Scalar speed (world units / second). */
  speed: number;
  /** Seconds since spawn. */
  age: number;
  /** Lifetime in seconds; projectile expires when age >= maxAge. */
  maxAge: number;
  /** Seconds of warning/pre-fire before the hitbox becomes live. */
  telegraphDuration: number;
  /** True once the projectile is live and can damage the player. */
  active: boolean;
  /** Boomerang returning phase flag. */
  returning?: boolean;
  /** Splitter that still has shards to emit on expiry. */
  hasSplit?: boolean;
  /** Already rewarded a graze this projectile. */
  grazed: boolean;
  /** Already counted as a dodge (expired or passed without hitting). */
  dodged: boolean;
  /** Whether the shot leads the player's velocity when launched. */
  predictive?: boolean;
  /** Absolute run-clock time (seconds) when the projectile becomes dangerous. */
  dangerStartTime?: number;
  color: string;
}

export type PlayerSkillshotKind = 'q_bolt' | 'w_arc';

export interface PlayerSkillshot {
  id: string;
  kind: PlayerSkillshotKind;
  pos: Vec2;
  vel: Vec2;
  angle: number;
  radius: number;
  age: number;
  maxAge: number;
  color: string;
  piercing: boolean;
}

export interface TrainingTarget {
  id: string;
  pos: Vec2;
  vel: Vec2;
  radius: number;
  hp: number;
  maxHp: number;
  age: number;
  /** Counts down from 1 → 0 after taking a hit, for render flash. */
  hitFlash: number;
  /** Score value awarded on destruction. */
  value: number;
  /** Orbiting targets (stationary center + radius orbit) use this angle. */
  orbitAngle?: number;
}

export type MoveMarkerKind = 'move' | 'stop' | 'blink' | 'dash';

export interface MoveMarker {
  id: string;
  pos: Vec2;
  age: number;
  maxAge: number;
  kind: MoveMarkerKind;
}

export interface Afterimage {
  pos: Vec2;
  angle: number;
  alpha: number;
  color: string;
}

export type PlayerCastKind = 'q' | 'w' | 'dash' | 'blink';

export interface PlayerState {
  pos: Vec2;
  vel: Vec2;
  facingAngle: number;
  moveTarget: Vec2 | null;
  isMoving: boolean;
  isStopped: boolean;
  stopPoseTimer: number;
  radius: number;
  grazeRadius: number;
  speed: number;
  hp: number;
  maxHp: number;
  invulnTimer: number;
  hitFlashTimer: number;
  castAnimTimer: number;
  castKind: PlayerCastKind | null;
  runPhase: number;
  dashTimer: number;
  dashDir: Vec2;
  dashCooldown: number;
  dashMaxCooldown: number;
  blinkCooldown: number;
  blinkMaxCooldown: number;
  qCooldown: number;
  qMaxCooldown: number;
  wCooldown: number;
  wMaxCooldown: number;
  afterimages: Afterimage[];
}

export interface CameraState {
  x: number;
  y: number;
  locked: boolean;
  shake: number;
}

/* ========================================================================== *
 * Run statistics
 * ========================================================================== */

export interface RunStats {
  /** Seconds survived this run. */
  elapsed: number;
  score: number;
  dodges: number;
  grazes: number;
  sJukes: number;
  hitsTaken: number;
  shotsFired: number;
  shotsHit: number;
  targetsDestroyed: number;
  combo: number;
  maxCombo: number;
  /** Recent hit-reaction samples in milliseconds (used for avg/peak readouts). */
  reactionTimesMs: number[];
  /** Run-clock timestamps (seconds) of player input commands, for APM calc. */
  inputTimestamps: number[];
  peakApm: number;
  currentApm: number;
}

export function createEmptyRunStats(): RunStats {
  return {
    elapsed: 0,
    score: 0,
    dodges: 0,
    grazes: 0,
    sJukes: 0,
    hitsTaken: 0,
    shotsFired: 0,
    shotsHit: 0,
    targetsDestroyed: 0,
    combo: 0,
    maxCombo: 0,
    reactionTimesMs: [],
    inputTimestamps: [],
    peakApm: 0,
    currentApm: 0,
  };
}

/* ========================================================================== *
 * Events (VFX / audio / UI feedback bus)
 * ========================================================================== */

export type GameEventType =
  | 'move_click'
  | 'stop_cmd'
  | 'cast_q'
  | 'cast_w'
  | 'dash'
  | 'blink'
  | 'graze'
  | 's_juke'
  | 'target_hit'
  | 'target_kill'
  | 'player_hit'
  | 'beam_fire'
  | 'aoe_detonate'
  | 'orb_split'
  | 'game_over';

/**
 * Structured event emitted by the simulation tick.
 * `pos` is in world coordinates; `value` carries event-specific magnitude
 * (score delta, damage, combo, etc.).
 */
export type GameEvent =
  | { type: 'move_click'; pos?: Vec2; angle?: number; color?: string; value?: number }
  | { type: 'stop_cmd'; pos?: Vec2; angle?: number; color?: string; value?: number }
  | { type: 'cast_q'; pos?: Vec2; angle?: number; color?: string; value?: number }
  | { type: 'cast_w'; pos?: Vec2; angle?: number; color?: string; value?: number }
  | { type: 'dash'; pos?: Vec2; angle?: number; color?: string; value?: number }
  | { type: 'blink'; pos?: Vec2; angle?: number; color?: string; value?: number }
  | { type: 'graze'; pos?: Vec2; angle?: number; color?: string; value?: number }
  | { type: 's_juke'; pos?: Vec2; angle?: number; color?: string; value?: number }
  | { type: 'target_hit'; pos?: Vec2; angle?: number; color?: string; value?: number }
  | { type: 'target_kill'; pos?: Vec2; angle?: number; color?: string; value?: number }
  | { type: 'player_hit'; pos?: Vec2; angle?: number; color?: string; value?: number }
  | { type: 'beam_fire'; pos?: Vec2; angle?: number; color?: string; value?: number }
  | { type: 'aoe_detonate'; pos?: Vec2; angle?: number; color?: string; value?: number }
  | { type: 'orb_split'; pos?: Vec2; angle?: number; color?: string; value?: number }
  | { type: 'game_over'; pos?: Vec2; angle?: number; color?: string; value?: number };

/* ========================================================================== *
 * Game state
 * ========================================================================== */

export type GamePhase = 'menu' | 'playing' | 'paused' | 'gameover';

export interface GameState {
  phase: GamePhase;
  mode: GameModeId;
  difficulty: DifficultyId;
  characterId: CharacterId;
  arenaWidth: number;
  arenaHeight: number;
  /** Simulation tick counter (monotonic within a run). */
  tick: number;
  player: PlayerState;
  camera: CameraState;
  projectiles: EnemyProjectile[];
  playerShots: PlayerSkillshot[];
  targets: TrainingTarget[];
  moveMarkers: MoveMarker[];
  stats: RunStats;
  /** Countdown to next enemy projectile wave, in seconds. */
  spawnTimer: number;
  /** Countdown to next training target spawn, in seconds. */
  targetSpawnTimer: number;
  /** Difficulty ramp accumulated over the run. */
  difficultyScale: number;
  /** Events emitted during the current tick; consumers drain + clear. */
  events: GameEvent[];
  /** Deterministic PRNG state (seeded per run). */
  rngState: number;
}

/* ========================================================================== *
 * Persistence
 * ========================================================================== */

export interface HighScoreEntry {
  mode: GameModeId;
  difficulty: DifficultyId;
  score: number;
  characterId: CharacterId;
  /** ISO-8601 timestamp. */
  date: string;
  rank: string;
}

/* ========================================================================== *
 * Input commands
 * ========================================================================== */

export type InputCommand =
  | { type: 'move'; worldPos: Vec2 }
  | { type: 'stop' }
  | { type: 'cast_q'; worldPos: Vec2 }
  | { type: 'cast_w'; worldPos: Vec2 }
  | { type: 'dash'; worldPos: Vec2 }
  | { type: 'blink'; worldPos: Vec2 };

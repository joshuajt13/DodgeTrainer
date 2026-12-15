# Architecture — DodgeTrainer

## Overview
DodgeTrainer is a client-only single-page web app. A **pure-TypeScript simulation
engine** (`src/engine/`) advances a deterministic fixed-timestep game state from
timestamped `InputCommand`s (right-click move, hold/drag move, `S` Stop, hotkeys),
independent of rendering and browser APIs so it can be tested headlessly in Vitest.
An **input layer** (`src/input/`) translates pointer/keyboard/Pointer-Lock events into
those commands; a **2D Canvas renderer** (`src/render/`) draws the current state every
animation frame with 100% original procedural/vector visuals; **settings**
(`src/settings/`) persist League-style mouse options to `localStorage`; **React UI**
(`src/ui/`) provides HUD, Settings modal, Drill selector, and Post-run summary; and
**drills** (`src/drills/`) are data-driven configs/plugins that spawn projectiles via a
registry. All extension points (projectile registry, drill plugin interface, ability
slots, settings schema, telemetry/replay hook) are data-driven so the owner can add
custom features without touching engine core.

## System diagram
```mermaid
flowchart LR
    subgraph Browser["Browser (client-only, no backend)"]
        DOM["DOM / React UI - src/ui/"] -->|settings edits| SET["Settings store - src/settings/ (schema + localStorage)"]
        EVT["Pointer / Keyboard / PointerLock events"] --> INP["Input layer - src/input/"]
        SET -->|MouseSettings, keybinds, cursor| INP
        SET -->|cursor scale, camera speed| RND
        INP -->|InputCommand[] (Move, Stop, Hotkey, Center, LockToggle)| SIM["Simulation engine - src/engine/ (pure TS, fixed timestep)"]
        DRL["Drills + projectile registry - src/drills/"] -->|DrillConfig, spawn spec| SIM
        SIM -->|GameState snapshot| RND["Canvas 2D renderer - src/render/ (original visuals)"]
        SIM -->|GameState / events| UI["React HUD & Post-run - src/ui/"]
        SIM -->|Telemetry / replay frames| TEL["Telemetry / replay hook - src/engine/telemetry"]
    end
    SET -.->|persisted JSON| LS[("localStorage")]
```

## Components
| Component | Responsibility | Owner task | Status |
| --- | --- | --- | --- |
| `src/engine/` | Pure-TS deterministic fixed-timestep simulation: player movement, right-click pathing/move orders, `S` Stop (halt + clear queue), collision/hitboxes, projectile ticking, seeded RNG, telemetry/replay hook | TBD | Planned |
| `src/input/` | Translate raw browser events into timestampled `InputCommand`s; Pointer Lock virtual cursor for mouse speed; right-click hold/drag; hotkey dispatch; unlocked edge-pan/center fallback | TBD | Planned |
| `src/render/` | Canvas 2D renderer decoupled from engine; original procedural/vector player, arena, ground target-click indicator, projectiles, hit effects, optional hitbox overlay | TBD | Planned |
| `src/settings/` | Settings schema + defaults + validation; `localStorage` persistence; live-apply of MouseSettings and hotkeys | TBD | Planned |
| `src/ui/` | React shell: HUD (timer, hit/dodge counts, current drill), Settings modal, Drill selector, Post-run summary | TBD | Planned |
| `src/drills/` | Drill/mode plugin interface + `DrillConfig` data; projectile archetype registry; baseline M1 drills; ability/dash slot definitions | TBD | Planned |
| `src/app/` | Bootstrap: game loop (requestAnimationFrame accumulator -> fixed engine ticks), wiring input -> engine -> render/ui | TBD | Planned |

## Interfaces and data flow
All cross-boundary contracts are pure TypeScript types. Engine types import nothing
from DOM/browser APIs.

```ts
// src/engine/types.ts
export type Vec2 = { x: number; y: number };
export type EntityId = string;

export interface GameState {
  tick: number;               // fixed-timestep tick counter (deterministic)
  timeMs: number;             // tick * FIXED_DT
  seed: number;               // RNG seed (deterministic replay)
  phase: 'idle' | 'running' | 'ended';
  player: {
    id: EntityId;
    pos: Vec2;
    radius: number;           // original hitbox radius
    velocity: Vec2;           // zeroed on Stop
    moveOrders: Vec2[];       // queued destinations; cleared on Stop
    facing: Vec2;
    alive: boolean;
  };
  projectiles: Projectile[];
  drillId: string;
  stats: { hits: number; dodges: number; elapsedMs: number };
  rngState: number;
}

export interface Projectile {
  id: EntityId;
  archetypeId: string;        // key into ProjectileArchetype registry
  pos: Vec2;
  velocity: Vec2;
  radius: number;
  shape: 'circle' | 'line' | 'cone' | 'wave'; // original hitbox shapes
  ttlMs: number;
  hostile: boolean;
  // owner-defined visual params (original rendering only)
  visual: { hue?: number; trail?: boolean; scale?: number };
}

// src/engine/input.ts — InputCommand includes Stop
export type InputCommand =
  | { type: 'MoveTo'; atMs: number; worldPos: Vec2 }         // right-click destination
  | { type: 'MoveHold'; atMs: number; worldPos: Vec2 }       // right-click hold/drag cancel
  | { type: 'Stop'; atMs: number }                            // S key = immediate stop + clear orders
  | { type: 'Hotkey'; atMs: number; slot: string; pressed: boolean } // S/D/F/skillshot slots
  | { type: 'CenterCamera'; atMs: number }                    // Space
  | { type: 'ToggleCursorLock'; atMs: number }               // Y

// src/engine/engine.ts
export interface Engine {
  createState(config: DrillConfig, seed: number): GameState;
  step(state: GameState, commands: InputCommand[], dtMs: number): GameState; // pure, fixed dt
  // replay/telemetry hook
  snapshot(state: GameState): ReplayFrame;
}

// src/settings/schema.ts
export interface MouseSettings {
  cursorScale: number;        // 0–100 slider
  mouseSensitivity: number;   // multiplier, applied in Pointer Lock virtual-cursor mode
  cameraMoveSpeed: number;    // unlocked/edge-pan zoom/camera speed
  cameraMode: 'locked' | 'unlocked'; // locked/centered arena default
  pointerLockEnabled: boolean;       // virtual cursor mode when true
  hotkeys: { [slot: string]: string }; // slot -> key, defaults: stop='S', dash='D', flash='F'
}

// src/drills/types.ts
export interface ProjectileArchetype {
  id: string;
  radius: number;
  speed: number;
  shape: Projectile['shape'];
  ttlMs: number;
  visual: { color: string; trail: boolean; strokeWidth?: number }; // original procedural
}

export interface DrillConfig {
  id: string;
  name: string;
  description: string;
  arena: { width: number; height: number };
  durationMs?: number;
  playerStart: Vec2;
  projectileArchetypes: ProjectileArchetype[];
  spawner: DrillSpawner;     // plugin: (ctx) => ProjectileSpawnSpec[]
}

export interface DrillSpawner {
  update(ctx: { tick: number; timeMs: number; rng: () => number; state: GameState }): ProjectileSpawnSpec[];
}
```

Data flow:
- **Input -> Engine**: `src/app` collects browser events via `src/input`, emits
  `InputCommand[]` stamped with `atMs`, and drains them into the engine at fixed ticks.
  `Stop` is applied before physics integration in the same tick: `velocity = {0,0}` and
  `moveOrders = []`.
- **Engine -> Render/UI**: engine returns an immutable `GameState`; renderer reads it each
  `requestAnimationFrame`, UI subscribes to derived summary/state events.
- **Settings -> Input/Render**: `MouseSettings` persisted as JSON in `localStorage`;
  live changes update virtual-cursor sensitivity, cursor scale, camera mode/speed, and
  keybind dispatch.
- **Drills -> Engine**: `DrillConfig` + `DrillSpawner` plugin produces spawn specs each
  tick via the seeded RNG; archetypes resolved from the projectile registry.
- **Telemetry/replay hook**: `snapshot(state)` per tick feeds an optional recorder for
  replays/slow-mo and reaction telemetry (M2+ slot 4).

External dependencies: none (no backend, no external services, no credentials).

## Technology choices
| Area | Choice | Rationale | Decision |
| --- | --- | --- | --- |
| Language/runtime | TypeScript + Vite + React | Fast browser dev, typed contracts, lightweight UI for HUD/modals/summary | D-003 (Proposed) |
| Simulation | Pure-TS fixed-timestep engine | Deterministic, headless-testable in Vitest, decoupled from rendering | D-003 (Proposed) |
| Rendering | HTML5 2D Canvas with procedural/vector original visuals | 60fps+, zero external art/IP, easy to extend | D-002 / D-003 (Proposed) |
| Input/mouse feel | Pointer Lock virtual cursor + unlocked fallback; right-click move; `S` Stop | League-style mouse settings & feel (cursor scale, sensitivity, camera speed, hotkeys) | D-004 (Proposed) |
| Persistence | Browser `localStorage` (settings only) | No backend/accounts in M1 | D-003 (Proposed) |
| Testing | Vitest (headless engine/settings tests) | Deterministic engine and data contracts are unit-testable without a browser | D-003 (Proposed) |
| Hosting | Local Vite dev/preview in M1; hosting TBD for later releases | No server needed in M1 | Open question |

## Browser Pointer Lock & mouse-speed technical design (D-004)
- **Right-click move**: `contextmenu` prevented on the canvas; `mousedown`/`mousemove`
  (while right button held) and `mouseup` produce `MoveTo`/`MoveHold` world-space
  targets via screen->world transform. An original target-click ground indicator renders
  at the destination; hold/drag updates the indicator and re-issues move orders.
- **Unlocked mode fallback**: normal OS cursor; cursor rendered via original
  canvas/SVG cursor scaled by `cursorScale`. `mouseSensitivity` is applied as a
  movement multiplier only where a virtual cursor is active; in unlocked mode the
  Settings modal shows a transparent browser-limitation notice explaining that OS
  cursor speed is OS-controlled and sensitivity applies inside Pointer Lock mode.
  Unlocked camera supports `cameraMode: 'unlocked'` with edge-pan/camera-move at
  `cameraMoveSpeed`, `Space` centers on player, `Y` toggles lock/centered arena.
- **Pointer Lock virtual cursor mode**: on user gesture (canvas click / toggle), request
  `canvas.requestPointerLock()`. While locked, raw `movementX/movementY` deltas advance
  an in-game virtual cursor by `mouseSensitivity * cursorScale` factor; the OS cursor
  is hidden and an original canvas-rendered cursor is drawn at the virtual position.
  Movement deltas are clamped/sanitized against spikes. `pointerlockchange`/
  `pointerlockerror` handlers transparently fall back to unlocked mode. `Esc` exits
  lock per browser policy; settings remain persisted.
- **Cursor Scale (0–100)**: maps to original cursor draw size and hit-area visual scale
  (not a copied cursor asset; original canvas/SVG design).
- **Hotkeys**: mapping stored in `MouseSettings.hotkeys`, default `stop: 'S'`, extensible
  slots for `dash: 'D'`, `flash: 'F'`, skillshot keys; `keydown` dispatches `Hotkey`/
  `Stop` commands; rebinding captured in Settings modal with conflict checks.

## Non-functional requirements
- **Performance**: >= 60fps on a typical desktop browser during baseline drills; engine
  fixed timestep (e.g., 60 Hz logical tick with rAF accumulator) decoupled from render;
  projectile pooling/caps to bound worst-case frame cost.
- **Determinism**: identical seed + same timestamped input script -> identical state
  hash; engine has no randomness outside seeded RNG and no dependence on wall clock.
- **Reliability/recovery**: settings validated against schema with safe defaults on
  corrupt `localStorage`; no data loss beyond settings persistence.
- **Accessibility/UX**: keyboard-reachable Settings modal and controls; scalable cursor;
  clear browser-limitation notices; responsive canvas sizing.
- **Privacy/security**: client-only, no telemetry exfiltration, no external sends, no
  credentials; any future secret uses environment variables only, never committed.
- **IP compliance**: zero copied animations/sprites/audio/names; 100% original
  procedural/vector assets enforced in review (D-002).

## Environments
| Environment | Purpose | Access owner |
| --- | --- | --- |
| Local | Development and testing via Vite | Project owner |
| Staging | Independent verification (local preview build) | Reviewer / owner |
| Production | Release (hosting TBD) | Project owner |

## Constraints
- Must not copy League of Legends or `loldodgegame` animations, sprites, audio,
  champion/ability names, icons, or any third-party IP — all visuals/effects/UI 100%
  original (D-002).
- Must preserve League-style controls: right-click click-to-move, `S` = Stop
  (immediate halt + clear queued orders), cursor scale, mouse sensitivity, camera move
  speed, customizable hotkeys (D-004).
- Simulation must remain deterministic and decoupled from rendering (D-003).
- No backend, accounts, external sends, or credential exposure in M1.
- No application code before owner plan approval (D-001).
- Cost limits: no paid overages without explicit owner approval.

## Risks and open questions
| # | Item | Impact | Next step |
| --- | --- | --- | --- |
| 1 | Pointer Lock availability/user-gesture/Esc nuances across browsers | M | Unlocked fallback + limitation notice; test in target browsers |
| 2 | Frame-rate-coupled physics causing divergence | M | Fixed-timestep accumulator + seeded RNG; replay hash Vitest |
| 3 | IP similarity creep in visuals/names | H | D-002 review checklist; original naming and procedural art |
| 4 | Projectile-heavy drills drop below 60fps | M | Pooling, caps, canvas batching, perf test |
| 5 | Settings schema churn as owner adds custom features | L | Versioned `settingsSchemaVersion` + migration/defaults |
| 6 | Awaiting owner approval of stack/scope (D-001/D-003) | H | Owner review of PLAN before any implementation |

Related decisions: `docs/DECISIONS.md` (D-001 approval gate, D-002 zero-IP, D-003 stack,
D-004 controls/settings)

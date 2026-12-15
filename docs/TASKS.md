# Tasks — DodgeTrainer

Status values: `Backlog` · `Ready` · `In progress` · `Blocked` · `In verification` · `Done`.

## Rules
- One owner agent per task. No subdelegation.
- A task is `Ready` only when scope, requirements, acceptance criteria, and a verification agent are filled in.
- The verification agent must be a **different agent** from the implementer.
- Dependencies must be `Done` before a dependent task starts, unless noted as safely parallel.
- Evidence is required before `In verification`; verification evidence before `Done`.
- Only Gemini 4 Neon assigns; only the owner changes approved scope.
- M0 hard gate: **no application implementation starts until D-001 (owner plan approval) is Accepted** in `docs/DECISIONS.md` and `docs/HANDOFF.md` — **satisfied: D-001 Approved (2026-12-15)**.

## Task board
| ID | Title | Owner agent | Parallel group | Depends on | Status |
| --- | --- | --- | --- | --- | --- |
| T-001 | M0 Documentation & Plan Tailoring | DeepSeek V4.1 Flash High (4-worker parallel swarm, `thinkingOptionId: "high"`) | A | — | In progress — remediation (N-03 `AGENTS.md` status fix) in progress; pending final Astra re-verification |
| T-002 | M1 Project Scaffold | DeepSeek V4.1 Flash High | B | T-001, D-001 approval | In verification — scaffold implemented; remediation in progress, pending final Astra re-verification |
| T-003 | M1 Pure-TS Simulation Engine | DeepSeek V4.1 Flash High | B | T-002 | In verification — implemented; 36/36 Vitest passing; remediation in progress, pending final Astra re-verification |
| T-004 | M1 League-Style Input & Mouse Settings | DeepSeek V4.1 Flash High | B | T-002 | In verification — implemented; 36/36 Vitest passing; remediation in progress, pending final Astra re-verification |
| T-005 | M1 Original HTML5 Canvas Renderer, HUD & Settings UI | Claude Sonnet 5.5 (frontend/UI specialist; manager may assign DeepSeek V4.1 Flash High in swarm) | B | T-002, T-003 | In verification — implemented; `vite build` exit 0; remediation in progress, pending final Astra re-verification |
| T-006 | M1 Automated Verification Suite | DeepSeek V4.1 Flash High | B | T-003, T-004, T-005 | In verification — 36/36 Vitest passing, `tsc --noEmit` exit 0, `vite build` exit 0; remediation in progress, pending final Astra re-verification |

## Task details

### T-001 — M0 Documentation & Plan Tailoring
- Owner: DeepSeek V4.1 Flash High parallel swarm (4 workers, `thinkingOptionId: "high"`)   Parallel group: A   Depends on: —
- Scope: documentation and plan files only — `README.md`, `docs/OWNER-REQUEST.md`, `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, `docs/DECISIONS.md`, `docs/TASKS.md`, `docs/TESTING.md`, `docs/HANDOFF.md`, `plan.md`. No application code. `AGENTS.md`, `paseo.json`, `scripts/check-plan.py` are frozen and untouched in M0.
- Parallel swarm slice → file split (file-disjoint; no two workers write the same file):
  | Slice | Worker agent | Owned files |
  | --- | --- | --- |
  | 1 | DeepSeek V4.1 Flash High | `README.md`, `docs/OWNER-REQUEST.md`, `docs/PRODUCT.md` |
  | 2 | DeepSeek V4.1 Flash High | `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, `docs/DECISIONS.md` |
  | 3 | DeepSeek V4.1 Flash High | `docs/TASKS.md`, `docs/TESTING.md` |
  | 4 | DeepSeek V4.1 Flash High | `docs/HANDOFF.md`, `plan.md` |
- Requirements:
  - Tailor all M0 docs to DodgeTrainer with zero angle-bracket template placeholders remaining.
  - Document 100% original visuals/animations/effects/UI with strictly no copied loldodgegame or League of Legends assets/IP (D-002).
  - Document League-style mouse settings: cursor scale, mouse speed/sensitivity with pointer-lock + fallback, camera move speed, right-click move feel, and customizable hotkeys (D-004).
  - Document `S` key = Stop: immediately halts movement and clears queued movement orders (D-004).
  - Document proposed M1 stack: TypeScript + Vite + React + decoupled HTML5 2D Canvas simulation engine (`src/engine/`), Vitest, `tsc --noEmit` (D-003).
  - Document milestones M0 (Plan Approval — current), M1 (Core Dodge Arena & League-Style Controls), M2 (Custom Features & Dual Skillshot Mode), M3 (Polish, Analytics & Replay).
  - `plan.md` follows the Living Plan rules: exact H2 order `## Goal`, `## Current State`, `## Next Steps`, `## Last Updated`, comfortably under 100 lines and under 6144 bytes, date 2026-12-15.
  - `docs/HANDOFF.md` initially set the M0 gate state (Phase `Plan awaiting owner approval`, Milestone `M0 — plan approval`, Owner approval gate `PENDING — implementation blocked`, D-001); now superseded by D-001 approval (2026-12-15) and the full playtest-build handoff.
- Acceptance criteria:
  - No angle-bracket template placeholders remain in any of the 10 documented files.
  - `python3 scripts/check-plan.py` exits 0 with no warnings (`plan.md` <= 100 lines and <= 6144 bytes).
  - All docs agree on project identity, M0/M1/M2/M3 milestones, task IDs T-001..T-006, D-001..D-004 references, and the plan approval gate.
  - T-002..T-006 had named independent verifiers different from their implementers; the pre-approval `Blocked — awaiting D-001 owner approval` gate is now cleared (D-001 Approved 2026-12-15) and tasks are `In verification`.
- Verification: agent **GPT-6.3 Astra (`specialist-engineer`)** via `docs/TESTING.md`; checks: full placeholder audit across all M0 docs, cross-document consistency review, diff inspection, and `python3 scripts/check-plan.py` re-run from a clean state.
- Evidence: to be attached by the swarm and Astra (file list, placeholder audit grep output, `check-plan.py` output, verdict + date).
- Out of scope: any application source code, scaffold, dependencies, tests, `paseo.json` script changes, owner approval inference.
- Implementation evidence (2026-12-15): M0 docs tailored and approved (D-001 Approved); `AGENTS.md` status line found stale by GPT-6.3 Astra (finding N-03) and updated in remediation slice 3 to reflect Approved (D-001, 2026-12-15) and the implemented stack with 5 real `paseo.json` scripts.
- Blockers: none; remediation in progress pending final GPT-6.3 Astra re-verification.

### T-002 — M1 Project Scaffold
- Owner: DeepSeek V4.1 Flash High   Parallel group: B   Depends on: T-001, D-001 approval
- Status: **In verification — implemented; remediation in progress, pending final Astra re-verification**
- Scope: project scaffold and tooling only — `package.json`, lockfile, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/vite-env.d.ts`, minimal `src/styles/` base, `paseo.json` scripts.
- Requirements:
  - Initialize TypeScript + Vite + React + Vitest per D-003.
  - Configure `paseo.json` scripts for `typecheck` (`tsc --noEmit`), `test` (Vitest run), and `build` (Vite production build). Configure only scripts that pass; do not add placeholder scripts that falsely report success.
  - Create the folder skeleton for `src/engine/`, `src/input/`, `src/settings/`, `src/render/`, `src/ui/`, and `tests/` without implementing feature logic.
  - Keep all code and UI original; include no copied assets, names, or art.
- Acceptance criteria:
  - `npm install` succeeds from a clean state.
  - `npm run typecheck`, `npm run test` (with at least one real smoke assertion or omitted until tests exist — never an empty pass), and `npm run build` succeed.
  - App shell renders an original placeholder-free DodgeTrainer title screen with no gameplay implementation yet.
  - `paseo.json` contains only passing, configured scripts.
- Verification: agent **GPT-6.3 Astra (`specialist-engineer`)** via `docs/TESTING.md`; checks: clean install, `typecheck`, `test`, `build`, diff review, script audit.
- Evidence: install/build/typecheck/test command output, file list, Astra verdict.
- Out of scope: gameplay logic, input handling, mouse settings, renderer mechanics, custom features.
- Blockers: none (D-001 Approved 2026-12-15); remediation pending final Astra re-verification.

### T-003 — M1 Pure-TS Simulation Engine
- Owner: DeepSeek V4.1 Flash High   Parallel group: B   Depends on: T-002
- Status: **In verification — implemented; 36/36 Vitest passing; remediation in progress, pending final Astra re-verification**
- Scope: pure TypeScript engine — `src/engine/` (state, fixed-timestep loop, movement, stop, hitboxes/collision, projectile spawners/patterns, run scoring hooks) and engine tests under `tests/engine/`; no DOM, Canvas, React, or browser globals.
- Requirements:
  - Deterministic, frame-rate-independent movement model with right-click move orders and queued order support.
  - `S` key / stop command immediately halts movement and clears all queued movement orders on the same tick (D-004).
  - Circle/geometry hitbox collision math for champion, projectiles, and arena bounds, with unit-testable pure functions.
  - Original, configurable projectile patterns and spawners (no copied loldodgegame/League patterns, names, or art) with seeded determinism for tests.
  - Tunable difficulty/parameter surface designed for extensibility in M2.
- Acceptance criteria:
  - Engine has zero imports from React/DOM/Canvas modules.
  - Vitest suite covers movement, queued-order clearing, immediate `S` stop, hitbox collision, projectile spawning, and seeded determinism, with meaningful assertions.
  - `npm run typecheck` and `npm run test` pass.
  - No copied IP, names, or assets.
- Verification: agent **GPT-6.3 Astra (`specialist-engineer`)** via `docs/TESTING.md`; checks: independent re-run of typecheck + Vitest, code review for determinism/purity/no-IP, coverage of required behaviors.
- Evidence: test output with pass counts, file list, Astra verdict.
- Out of scope: rendering, input listeners, React UI, persistence, browser integration.
- Evidence (2026-12-15): `src/engine/` (index, math, simulation, spawner) implemented; Vitest suite `tests/engine.test.ts` (20 tests) + `tests/settings-input.test.ts` (16 tests) = 36/36 passing; `tsc --noEmit` exit 0; `vite build` exit 0; GPT-6.3 Astra first audit findings recorded for remediation, final re-verification pending.
- Blockers: none; remediation pending final Astra re-verification.

### T-004 — M1 League-Style Input & Mouse Settings
- Owner: DeepSeek V4.1 Flash High   Parallel group: B   Depends on: T-002
- Status: **In verification — implemented; 36/36 Vitest passing; remediation in progress, pending final Astra re-verification**
- Scope: input and settings modules — `src/input/`, `src/settings/`, and tests under `tests/input/`, `tests/settings/`; minimal wiring contract exported for T-005 UI.
- Requirements:
  - Right-click move with League-like click-to-move feel; movement orders forwarded to the engine; `S` key issues immediate stop and clears queued orders (D-004).
  - Pointer-lock path for accurate cursor-relative aim/movement plus a non-pointer-lock fallback that remains usable.
  - League-style configurable mouse settings: cursor scale, mouse speed/sensitivity, camera move speed, right-click move feel, and customizable hotkeys (D-004).
  - Settings persisted in `localStorage` with safe defaults, validation/clamping, versioned schema, and graceful handling of corrupt storage.
  - Original hotkey defaults and remap conflict handling; no League asset/name copying.
- Acceptance criteria:
  - Unit tests cover right-click move mapping, `S` immediate stop behavior, cursor scale/sensitivity/camera speed option handling, hotkey remapping and conflicts, and `localStorage` round-trip + corrupt-data fallback.
  - `npm run typecheck` and `npm run test` pass.
  - No direct DOM coupling in pure settings/mapping helpers.
- Verification: agent **GPT-6.3 Astra (`specialist-engineer`)** via `docs/TESTING.md`; checks: independent test re-run, settings persistence review, pointer-lock/fallback design review, no-IP review.
- Evidence: test output, settings schema summary, Astra verdict.
- Out of scope: Canvas rendering, engine internals, full settings modal styling (T-005), analytics/replay.
- Evidence (2026-12-15): `src/input/` + `src/settings/` implemented; 36/36 Vitest passing including right-click move, `S` immediate stop, hotkey remap, `localStorage` round-trip + corrupt-data fallback; `tsc --noEmit` exit 0; `vite build` exit 0; remediation in progress pending final Astra re-verification.
- Blockers: none; remediation pending final Astra re-verification.

### T-005 — M1 Original HTML5 Canvas Renderer, HUD & Settings UI
- Owner: Claude Sonnet 5.5 (frontend/UI; manager may reassign DeepSeek V4.1 Flash High in swarm)   Parallel group: B   Depends on: T-002, T-003
- Status: **In verification — implemented; `vite build` exit 0; remediation in progress, pending final Astra re-verification**
- Scope: renderer and UI — `src/render/`, `src/ui/`, `src/styles/`, integration in `src/App.tsx`, and UI tests under `tests/ui/`.
- Requirements:
  - 100% original HTML5 2D Canvas visuals, animations, effects, HUD, and UI; strictly no copied loldodgegame or League of Legends sprites, animations, fonts, icons, or IP (D-002).
  - Canvas renderer reads engine state through a decoupled interface; no engine rules duplicated in render code.
  - Live settings modal exposing cursor scale, mouse speed/sensitivity, camera move speed, right-click move feel, and customizable hotkeys, bound to `src/settings/`.
  - HUD shows run state and score; post-run summary screen with restart; `S` stop and right-click move feedback are visible.
  - Responsive layout, keyboard accessibility for modal controls, and pointer-lock fallback messaging.
- Acceptance criteria:
  - Production build and typecheck pass.
  - UI/component tests cover settings modal read/write and post-run summary behavior with real assertions.
  - Manual smoke check confirms right-click move, `S` stop, camera behavior, and settings changes apply live.
  - Zero-IP asset audit finds no copied or derivative assets.
- Verification: agent **GPT-6.3 Astra (`specialist-engineer`)** via `docs/TESTING.md`; checks: build/typecheck/test re-run, renderer/engine decoupling review, zero-IP audit, UI evidence review.
- Evidence: screenshots or recording of smoke run, test output, asset audit, Astra verdict.
- Out of scope: engine mechanics, new projectile patterns, M2 custom features, analytics/replay.
- Evidence (2026-12-15): `src/render/`, `src/ui/`/`components/`, `src/styles/`/`index.css`, `src/App.tsx`, `src/audio/` implemented; `vite build` exit 0; `tsc --noEmit` exit 0; remediation in progress pending final Astra re-verification.
- Blockers: none; remediation pending final Astra re-verification.

### T-006 — M1 Automated Verification Suite
- Owner: DeepSeek V4.1 Flash High   Parallel group: B   Depends on: T-003, T-004, T-005
- Status: **In verification — 36/36 Vitest passing, `tsc --noEmit` exit 0, `vite build` exit 0; remediation in progress, pending final Astra re-verification**
- Scope: verification tooling and tests — `tests/`, `scripts/` verification helpers, `paseo.json` `verify` script; may add tests but must not weaken implementation boundaries.
- Requirements:
  - Consolidate Vitest unit/simulation tests covering right-click move, `S` immediate stop + queued-order clearing, hitbox collision math, projectile spawners/patterns, mouse settings persistence, and hotkey remapping.
  - Add an automated zero-IP asset audit check (scans tracked assets/strings for forbidden copied names/assets) that fails loudly on violations.
  - Add a headless `verify` script running `tsc --noEmit`, Vitest, Vite production build, and the zero-IP audit.
  - No placeholder tests that pass without asserting anything.
- Acceptance criteria:
  - Single headless command passes from a clean state and fails on injected regressions (demonstrated for stop behavior and at least one settings test).
  - Test run reports real pass counts; coverage spans every M1 acceptance behavior.
  - `paseo.json` verify script is configured and passing; no unconfigured stub scripts remain.
- Verification: agent **GPT-6.3 Astra (`specialist-engineer`)** via `docs/TESTING.md`; checks: clean-state re-run of full verify suite, mutation/regression check, audit script review, diff review.
- Evidence: full command output, mutation check evidence, Astra verdict.
- Out of scope: new gameplay features, UI redesign, M2 E2E browser suite (deferred until M2 per testing strategy), release packaging.
- Evidence (2026-12-15): `tests/engine.test.ts` (20 tests) + `tests/settings-input.test.ts` (16 tests) = 36/36 Vitest passing; `tsc --noEmit` exit 0; `vite build` exit 0; remediation wave in progress pending final Astra re-verification.
- Blockers: none; remediation pending final Astra re-verification.

## Parallel ownership
| Group | Tasks | Shared surface | Coordination |
| --- | --- | --- | --- |
| A | T-001 | M0 documentation and `plan.md` | File-disjoint 4-worker swarm; Gemini 4 Neon freezes docs before M1 dispatch; Astra verifies |
| B | T-002..T-006 | `src/` module contracts, `paseo.json`, `tests/` | Only after D-001 approval and T-001 Done; T-002 scaffold first, then T-003/T-004 in parallel; T-005 after T-003; T-006 after T-003/T-004/T-005; no two agents edit the same file |

## Definition of done
Requirements met · acceptance criteria demonstrated · independent verification passed · evidence linked · docs updated · no new secrets or bypasses · handoff notes written.

## Escalation
Blocked more than one cycle, or a needed change outside scope → report to Gemini 4 Neon with the blocker and options. Never self-approve scope changes.

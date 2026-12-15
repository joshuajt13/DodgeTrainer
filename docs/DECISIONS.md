# Decision Log — DodgeTrainer

One entry per decision. Short, dated, and reversible where possible. Owner approvals of scope are decisions and belong here.

## Index
| ID | Title | Date | Status |
| --- | --- | --- | --- |
| D-001 | Owner approval gate for M0 plan & M1 scope | 2026-12-15 | Approved (2026-12-15) |
| D-002 | 100% original visuals & zero-IP policy | 2026-12-15 | Accepted (2026-12-15, under D-001) |
| D-003 | Tech stack & decoupled simulation architecture | 2026-12-15 | Accepted (2026-12-15, under D-001) |
| D-004 | League-style mouse settings & `S` stop contract | 2026-12-15 | Accepted (2026-12-15, under D-001) |

## Entry format
Each new decision uses this structure (no angle-bracket placeholders):
- Heading: `### D-NNN — short title`
- `Date:` YYYY-MM-DD
- `Status:` one of Proposed, Accepted, Rejected, or Superseded by D-NNN
- `Decider:` Owner or Gemini 4 Neon
- `Context:` what forced a choice
- `Decision:` what was chosen
- `Alternatives:` what else was considered and why rejected
- `Consequences:` trade-offs, follow-up work, task IDs
- `Evidence:` link or path

## D-001 — Owner approval gate for M0 plan & M1 scope
- Date: 2026-12-15
- Status: **Approved (2026-12-15)**
- Decider: owner
- Context: Engineering OS v1.0 requires an explicit owner decision before any application implementation. The M0 planning docs were prepared and the owner responded with an explicit full-build approval.
- Decision: Owner approved implementation and expanded the scope to a full playtest build, instructing the team to execute autonomously and notify the owner when it is ready to playtest. Verbatim owner approval:
  > "add all the dopest features and cook and execute dont wait for me. let me know once its ready to playtest. i want some sick models and characters for you to cook up."
- Expanded approved scope: full playable build with sick original playable characters/models; Skillshot + Dodge Arena; Pure Dodge Survival; S-Key Juke Drill; Blink/Dash Reaction Drill; Barrage Gauntlet; 5 original projectile archetypes; full League-style mouse settings + `S` Stop; synthesized Web Audio SFX; pro HUD/telemetry. All visuals, animations, characters, models, and audio remain 100% original (D-002).
- Alternatives: Waiting for another owner confirmation (rejected — owner explicitly said "execute dont wait for me"). Limiting to M1-only scope (rejected — owner asked for "all the dopest features" and "some sick models and characters").
- Consequences: M1/M2 implementation proceeds immediately under the approved scope; owner notification happens when ready to playtest; M3 polish/analytics/replay remains deferred pending playtest feedback; scope changes still require a new decision entry.
- Evidence: `docs/HANDOFF.md` owner approval gate; `docs/OWNER-REQUEST.md`; owner directive delivered via Gemini 4 Neon on 2026-12-15.

## D-002 — 100% original visuals & zero-IP policy
- Date: 2026-12-15
- Status: **Accepted (2026-12-15, under D-001)**
- Decider: owner
- Context: The owner wants a browser-based skill-dodging and skillshot training game inspired by `loldodgegame.com/skillshot/` but explicitly prohibited copying any original animations or any League of Legends animations/assets. The approved full build calls for sick original characters/models.
- Decision: Every visual, animation, effect, sprite, character/model, audio cue, and UI element is 100% original and procedurally drawn/styled. No assets, animations, sounds, names, or recognizable trade dress from `loldodgegame` or League of Legends are copied. The project is positioned as an original training game.
- Alternatives: Reusing or closely mimicking reference assets (rejected — IP/legal risk and explicit owner prohibition). Asset-store pack dependency (rejected — slows delivery and adds licensing overhead; original procedural canvas art preferred).
- Consequences: All renderer art, character/model designs, animations, and SFX are authored in-house (procedural Canvas + synthesized Web Audio); independent reviews must audit for accidental copying.
- Evidence: `docs/OWNER-REQUEST.md`; `docs/PRODUCT.md`; D-001.

## D-003 — Tech stack & decoupled simulation architecture
- Date: 2026-12-15
- Status: **Accepted (2026-12-15, under D-001)**
- Decider: owner (proposed by Gemini 4 Neon)
- Context: The full playable build needs a testable browser game that stays easy to extend with owner custom features and verifiable headlessly without a browser.
- Decision: TypeScript + Vite + React + HTML5 2D Canvas, with a pure-TS fixed-timestep simulation engine in `src/engine/` decoupled from rendering/input. Engine logic has no DOM/React dependency so Vitest can run deterministic headless tests; React handles shell/UI/HUD; Canvas draws the arena, characters/models, projectiles, and effects.
- Alternatives: Game engine framework (Phaser/Pixi) — rejected as heavier with less control over determinism/testing. Vanilla JS — rejected for lacking type safety at scale. DOM/CSS-only rendering — rejected as unsuited to smooth real-time dodging.
- Consequences: Two-layer boundary (engine vs. view) must be respected by all tasks; deterministic stepping enables drills/telemetry; `tsc --noEmit` and Vitest are verification gates; `paseo.json` exposes real `dev`, `test`, `typecheck`, `build`, `check-plan` scripts.
- Evidence: `docs/ARCHITECTURE.md`; `docs/TESTING.md`; `paseo.json`; D-001.

## D-004 — League-style mouse settings & `S` stop contract
- Date: 2026-12-15
- Status: **Accepted (2026-12-15, under D-001)**
- Decider: owner (proposed by Gemini 4 Neon)
- Context: The owner requested the same mouse settings available in League of Legends and the `S` key to stop movement/orders just like in League.
- Decision: Full build implements right-click-to-move (including hold/drag with original ground-click indicator), `S` as immediate Stop (halts movement and clears pending move/attack orders instantly), and League-style mouse settings: Cursor Scale, Mouse Speed/Sensitivity with Pointer Lock plus an unlocked fallback, Camera Move Speed, and customizable hotkeys, persisted in `localStorage`. Defaults mirror League-style semantics and are remappable.
- Alternatives: WASD-only movement (rejected — owner asked for League-style click-to-move). Pointer-lock-only sensitivity (rejected — falls back gracefully when pointer lock is unavailable or declined). Hardcoded hotkeys (rejected — owner asked for customizable hotkeys).
- Consequences: Input layer translates mouse/keyboard into engine orders; `S` stop has a dedicated engine command and tests; settings UI + persistence ship in the build; camera pan applies when unlocked/edge-panning.
- Evidence: `docs/OWNER-REQUEST.md`; `docs/PRODUCT.md`; D-001.

## Open decisions
| ID | Question | Needed by | Owner |
| --- | --- | --- | --- |
| M3 scope | Which polish/analytics/replay features to prioritize after playtest feedback? | After playtest | Owner |

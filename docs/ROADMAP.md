# Roadmap — DodgeTrainer

## Guiding sequence
Plan approval → thin end-to-end slice (M1) → owner-selected custom features (M2) → polish, analytics & replay (M3). Each milestone ships only after independent verification (see `docs/TESTING.md`) and a recorded owner decision where scope changes.

## Milestones
| ID | Milestone | Outcome | Depends on | Exit criteria | Status |
| --- | --- | --- | --- | --- | --- |
| M0 | Plan approved | Owner-approved scope recorded; zero application code | — | Tailored docs, `plan.md`, `AGENTS.md`, `README.md`, `paseo.json` complete; independently verified by GPT-6.3 Astra; explicit owner approval recorded in `docs/HANDOFF.md` (D-001 Accepted) | Current — awaiting owner approval |
| M1 | Core Dodge Arena & League-Style Controls | Playable original browser-based dodge arena with League-style mouse/stop controls and deterministic headless tests | M0 | Vite + React + TypeScript scaffold; pure-TS fixed-timestep engine (`src/engine/`); 100% original HTML5 2D Canvas renderer; right-click-to-move + `S` immediate Stop; League-style mouse settings (cursor scale, mouse speed/sensitivity with pointer-lock + fallback, camera move speed, customizable hotkeys, `localStorage` persistence); core original projectile archetypes (Linear Bolt, Fast Snipe, Wide Wave, Delayed Ground AOE); difficulty presets + custom sliders; HUD + post-run summary + local high scores; Vitest headless suite + `tsc --noEmit` pass; independent review | Not started |
| M2 | Custom Features & Dual Skillshot Mode | Owner-selected custom features plus dual skillshot/dodge mode | M1 | Owner selects custom-feature slots and approves scope via a recorded decision; Dual Skillshot + Dodge mode; Dash/Blink (`D`/`F`) trainer; Custom Drill Editor with JSON import/export; Hitbox overlay; Playwright browser E2E; independent review | Not started |
| M3 | Polish, Analytics & Replay | Telemetry, replay, audio, and training polish | M2 | Reaction-time telemetry; 3-second slow-motion death replay; original Web Audio procedural SFX; training playlists; performance polish; independent review | Not started |

## Releases
| Version | Scope | Verification | Release date | Notes |
| --- | --- | --- | --- | --- |
| v0.1 | M1 core arena, controls, projectile archetypes, local high scores | Vitest headless suite + `tsc --noEmit` + independent review | TBD | Internal milestone build |
| v0.2 | M2 custom features & Dual Skillshot mode | Vitest + Playwright E2E + independent review | TBD | Owner-selected slots |
| v1.0 | M3 polish, analytics, replay, procedural SFX | Full suite + independent review | TBD | First stable release candidate |

## Dependencies between milestones
- M1 depends on M0 approval (D-001 Accepted) — no application code before owner approval.
- M1 engine (`src/engine/`) and projectile archetype data model are prerequisites for M2 mode/drill features and M3 telemetry/replay, so M1 must freeze its simulation event schema first.
- M2 custom-feature slots are chosen by the owner before or after M1; the selection is recorded as a decision before M2 implementation starts.
- M3 replay and telemetry consume the M1 event schema and M2 drill definitions; defer items cannot land without touching that schema.

## Suggested custom-feature slots (owner-customizable)
The owner may confirm, replace, or defer these slots before or after M1. They are proposals only until recorded as a decision in `docs/DECISIONS.md`.
- **Dual Skillshot + Dodge mode** — dodge incoming skillshots while aiming and firing your own.
- **Dash/Blink trainer (`D`/`F`)** — cooldown-aware mobility drill with timing feedback.
- **Custom Drill Editor** — author projectile patterns and share/import via JSON.
- **Hitbox overlay** — visualize collision radii/hitboxes for training.
- **Additional custom slots** — owner-proposed features welcome; accept only via recorded scope approval.

## Deferred / not planned
- **Backend accounts / cloud persistence** — deferred because M1 is local-only and browser-storage first; revisit only if owner requests sync.
- **Multiplayer / netcode** — deferred because scope is single-player training; revisit after v1.0 if owner requests.
- **Mobile touch controls** — deferred because League-style right-click/mouse behavior is desktop-first; revisit after desktop polish (post-M3).

## Change control
Scope changes require owner approval, then a `docs/DECISIONS.md` entry and a `docs/HANDOFF.md` update. No milestone moves without recorded approval.

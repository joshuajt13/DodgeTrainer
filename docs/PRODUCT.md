# Product — DodgeTrainer

## Problem
Players of top-down skill-dodging games (MOBA-style, twin-stick, bullet-hell) want to
sharpen reactive dodging and movement discipline — right-click click-to-move, instant
`S` Stop, cursor precision, comfortable mouse sensitivity — outside of live matches
where mistakes cost games and teammates. Existing aim/dodge trainers either target
FPS flick aim, expose no League-style mouse feel controls, or lean on copied
third-party art/animation that cannot be legally reused or extended. DodgeTrainer
gives a self-contained, browser-only training arena with League-style mouse feel
(cursor scale, sensitivity, camera pan speed, click-to-move, `S` Stop) and a
100% original, procedurally rendered skill-dodging experience built on a clean,
data-driven core the owner can extend with their own modes.

## Target users
| User | Need | Current workaround |
| --- | --- | --- |
| Competitive top-down/MOBA players | Practice avoiding skillshots with familiar right-click movement and instant `S` Stop | Live matches / custom lobbies (costly, no telemetry) |
| Mechanically focused grinders | A repeatable, low-friction drill loop with configurable mouse feel | Aim trainers that model FPS mouse feel, not click-to-move + camera |
| The project owner (primary builder) | A hackable, original codebase where custom drills/features can be added without fighting the core | Forking a closed/asset-encumbered online game or writing from scratch |
| Casual browser players | Zero-install training break with immediate feedback | Ad-hoc browser toys with no structure |

## Value proposition
Train the specific motor skills of skill-dodging — click-to-move pathing, instant
`S` stops, cursor precision, mouse sensitivity and camera comfort — in a fast,
zero-install browser arena whose visuals, effects, and drills are 100% original and
whose data-driven engine makes adding new custom features straightforward.

## In scope (owner-approved)
> Proposed M1 scope for owner review (D-001 still Pending). Only the owner checks these off
> or edits this section; Gemini 4 Neon proposes.

- [ ] Browser-only playable arena (single-page app, no install, no login) — **proposed**
- [ ] Original player avatar rendered with procedural/vector canvas visuals, mouse
  right-click (and hold/drag) click-to-move with an original ground target-click indicator — **proposed**
- [ ] `S` key = Stop: immediately halts movement and clears queued movement orders, matching League of Legends behavior — **proposed**
- [ ] League-style Mouse Settings persisted in `localStorage` and live-editable in a
  Settings modal: Cursor Scale (0–100), Mouse Speed / Sensitivity (multiplier; applied
  through Pointer Lock virtual-cursor mode with a transparent unlocked fallback and
  browser-limitation notice), Camera Move Speed (unlocked/edge-pan mode; plus
  locked/centered arena default, `Space` center, `Y` lock toggle), and customizable
  hotkeys (default `S` = Stop, extensible slots for `D`/`F`/skillshot keys) — **proposed**
- [ ] Original skillshot projectile system with deterministic hitboxes/collision; M1
  baseline drills (e.g., lane/directional skillshots, radial/burst waves) driven by a
  data-driven drill config — **proposed**
- [ ] HUD (run timer, dodge/hit counters, current drill), Drill selector, and Post-run
  summary UI (React) — **proposed**
- [ ] 100% original procedural/vector canvas visuals, hitboxes, effects, and UI — no
  copied `loldodgegame` or League of Legends animations, sprites, audio, names, or IP
  (D-002) — **proposed**
- [ ] Pure-TypeScript deterministic fixed-timestep simulation engine (`src/engine/`),
  fully headless-testable in Vitest — **proposed**
- [ ] Data-driven extension points: projectile registry, drill/mode plugin interface,
  ability/dash slot system, settings schema, telemetry/replay recorder hook — **proposed**
- [ ] 60fps+ target on a typical desktop browser — **proposed**

### Proposed M1 custom-feature slots (owner selection in M2+)
These are extension slots the architecture is designed to accept; the owner picks and
prioritizes which become features in M2+.

1. **Custom Skillshot / Drill Editor** — JSON import/export of patterns (speeds, angles,
   waves, sequences) for owner-authored drills.
2. **Dash / Blink / Flash Trainer** — `D`/`F` cooldown drills with 100% original
   energy-trail visual effects.
3. **Dual Skillshot + Dodge Mode** — fire original skillshots at moving targets while
   dodging (offense + evasion combined).
4. **Hitbox Overlay + 3-Second Slow-Motion Death Replay + Reaction Telemetry** —
   visible hitboxes, rewind-on-hit replay, dodge reaction-time stats.
5. **Training Playlists & Shareable Drill Codes** — ordered drill playlists and
   shareable encoded drill definitions (no backend; URL/local import).

## Out of scope
- **Copied or derived League of Legends / `loldodgegame` IP** — no animations, sprites,
  audio, champion names, ability names, icons, fonts, or UI art from either source.
  All visuals/effects must be 100% original (D-002, non-negotiable). Reason: owner
  constraint and IP compliance.
- **Backend, accounts, cloud saves, or leaderboards in M1** — all state stays in the
  browser (`localStorage` for settings only). Reason: zero-operations, offline-first,
  no server/credentials to manage.
- **Monetization, payments, or paid services** — no billing changes or paid API usage.
- **Real-time multiplayer or matchmaking** in M1.
- **Native desktop/mobile app packaging** in M1 — browser web app only (touch input not
  a M1 target).
- **Non-original asset pipeline** (e.g., importing Riot/LoL asset packs) — prohibited.
- **Anti-cheat / account-bound scoring** — not applicable without accounts.

## Success metrics
| Metric | Baseline | Target | How measured |
| --- | --- | --- | --- |
| Frame rate on typical desktop browser | TBD | >= 60 fps sustained during M1 baseline drills | Performance harness + manual DevTools FPS check |
| Input latency (click-to-move response) | TBD | Movement order applied within next simulation tick (<= 1 tick) | Deterministic engine unit test |
| `S` Stop correctness | TBD | Movement velocity zeroed and queued orders cleared on the same tick | Vitest engine test |
| Mouse settings coverage | TBD | All League-style settings (cursor scale, sensitivity, camera move speed, hotkeys) persisted and live-applied | Settings unit tests + manual check |
| Simulation determinism | TBD | Identical seed + input script -> identical state hash | Vitest headless replay test |
| Zero-IP compliance | TBD | 100% original procedural/vector visuals; independent review finds no copied assets/names | Independent review checklist (D-002) |
| Headless engine test coverage | TBD | Core movement/Stop/collision/spawner paths covered in Vitest | Test run output |

## Constraints and assumptions
- **Constraints**:
  - Browser-based, client-side only in M1; no backend, no accounts, no secrets.
  - Zero third-party IP: strictly no copied `loldodgegame` or League of Legends
    animations, sprites, audio, champion/ability names, or assets (D-002).
  - League-style controls/mouse feel are required behaviors: right-click click-to-move,
    `S` = Stop, cursor scale, mouse speed/sensitivity, camera move speed, customizable
    hotkeys (D-004).
  - Deterministic fixed-timestep simulation decoupled from rendering (D-003).
  - Plan-first gate: no application implementation until the owner approves (D-001).
  - Living plan cap: `plan.md` <= 120 lines / 6 KB.
  - No paid overages without explicit owner approval.
- **Assumptions** (owner to confirm):
  - M1 ships as a local browser app run via Vite (no hosting decision yet).
  - Pointer Lock is acceptable as the primary precise mouse-speed path, with an
    unlocked fallback for browsers/contexts where Pointer Lock is unavailable.
  - "League-style mouse settings" maps to Cursor Scale, Mouse Speed/Sensitivity,
    Camera Move Speed, and customizable hotkeys as defined above.
  - The owner will choose which M2+ custom-feature slot(s) to build after M1.

## Risks
| Risk | Impact | Mitigation | Owner |
| --- | --- | --- | --- |
| Accidental IP mimicry in visuals/names | H | D-002 review gate; original names/procedural art only; independent review checklist | Gemini 4 Neon / reviewer |
| Pointer Lock browser limitations (user gesture, Esc handling, unsupported contexts) | M | Transparent unlocked fallback + explicit browser-limitation notice; settings still persist | Worker + reviewer |
| Non-deterministic simulation (frame-rate coupling) | M | Fixed-timestep engine, seeded RNG, headless Vitest replay hash tests | Worker + reviewer |
| Scope creep into many custom features before M1 is solid | M | M1 scope frozen above; custom slots explicitly M2+ and owner-selected | Owner / Gemini 4 Neon |
| Performance drops below 60fps with many projectiles | M | Object pooling, canvas batching, projectile caps, perf test in M1 | Worker + reviewer |
| `S` Stop / queued-order edge cases diverge from League feel | L | Explicit InputCommand Stop contract + targeted engine tests | Worker + reviewer |

## Open questions
| # | Question | Owner of answer | Status |
| --- | --- | --- | --- |
| 1 | Approve the proposed M1 scope above (D-001)? | Owner | Open |
| 2 | Which M2+ custom-feature slot(s) should be prioritized first (1–5 above)? | Owner | Open |
| 3 | Confirm Pointer Lock + unlocked fallback is the accepted mouse-speed approach (D-004)? | Owner | Open |
| 4 | Preferred initial M1 baseline drill set (lane/directional, radial/burst, or other)? | Owner | Open |
| 5 | Any preference on hosting/deployment target for later releases (M1 is local-only)? | Owner | Open |

## Approval
- Plan presented on: TBD (pending manager handoff)
- Owner approval: Pending (do not implement until approved)
- Recorded in: `docs/DECISIONS.md` (D-001) and `docs/HANDOFF.md`

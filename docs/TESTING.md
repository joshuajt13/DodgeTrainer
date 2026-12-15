# Testing — DodgeTrainer

## Strategy
| Layer | What it proves | Tooling | Owner |
| --- | --- | --- | --- |
| Documentation / plan audit (M0) | M0 docs are tailored, consistent, placeholder-free, and `plan.md` complies with Living Plan limits | `python3 scripts/check-plan.py`, grep placeholder audit, manual cross-doc review by verifier | GPT-6.3 Astra (`specialist-engineer`, independent verifier) |
| Unit / simulation (M1) | Engine, input mapping, and settings logic are correct headlessly | Vitest + `tsc --noEmit` | DeepSeek V4.1 Flash High (T-003, T-004, T-006); GPT-6.3 Astra verifies |
| Integration / build (M1) | Engine ↔ input ↔ renderer contracts work and the app builds | Vitest, Vite production build, headless `verify` script in `paseo.json` | DeepSeek V4.1 Flash High (T-006); GPT-6.3 Astra verifies |
| End-to-end (M2) | Real browser flows work (move, `S` stop, settings, custom features, dual skillshot mode) | Playwright (added in M2; not configured in M0/M1) | Assigned M2 worker; GPT-6.3 Astra verifies |
| Manual QA (M1/M2) | UX feel: right-click move feel, `S` response, cursor scale, camera speed, pointer-lock + fallback | Checklist recorded in task evidence | Implementer + independent verifier |

## M0 verification (T-001)
- Command: `python3 scripts/check-plan.py` from repo root. Must exit 0 with no warnings and report `plan.md` <= 100 lines and <= 6144 bytes; hard caps are 120 lines / 6144 bytes.
- Placeholder audit: scan every M0 doc (`README.md`, `docs/OWNER-REQUEST.md`, `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, `docs/DECISIONS.md`, `docs/TASKS.md`, `docs/TESTING.md`, `docs/HANDOFF.md`, `plan.md`) for angle-bracket template placeholders; zero must remain.
- Cross-document consistency review by **GPT-6.3 Astra (`specialist-engineer`)**, who did not write the docs:
  - Same project identity (DodgeTrainer) and milestone labels M0/M1/M2/M3.
  - Same decisions D-001 (plan approval gate), D-002 (original assets/IP only), D-003 (TS + Vite + React + decoupled HTML5 2D Canvas engine + Vitest + `tsc --noEmit`), D-004 (League-style mouse settings + `S` Stop).
  - Same task IDs T-001..T-006; T-002..T-006 marked `Blocked — awaiting D-001 owner approval`.
  - `docs/HANDOFF.md` and `plan.md` both state owner approval is PENDING and no implementation may start.
- Gate: Astra must pass all M0 checks before Gemini 4 Neon presents the plan to the owner. No app code is written in M0.

## M1 headless verification strategy (T-002..T-006)
All M1 checks run headlessly via configured `paseo.json` scripts (no manual GUI required for automated gates):
- `typecheck`: `tsc --noEmit` with strict TypeScript settings.
- `test`: Vitest run with real assertions (no placeholder or assertion-free tests).
- `build`: Vite production build succeeds with no errors.
- `verify`: single command chaining typecheck, unit/simulation tests, build, and the zero-IP asset audit.

Required M1 test coverage:
- **Right-click move**: click-to-move orders set destination and move the champion toward it; queued orders are applied in order; League-like feel parameters are honored.
- **`S` Stop**: pressing `S` immediately halts movement on the same tick and clears all queued movement orders; verified both in pure input mapping and in engine simulation.
- **Hitbox collision math**: circle/geometry collision detection for champion vs. projectiles and arena bounds, including edge/tangent cases.
- **Projectile spawners / patterns**: original configurable patterns spawn deterministically with a seed; spawn intervals, directions, speeds, and lifetime are asserted; no copied loldodgegame/League patterns.
- **Mouse settings persistence**: cursor scale, mouse speed/sensitivity, camera move speed, right-click move feel, and customizable hotkeys round-trip through `localStorage`; defaults, validation/clamping, versioned schema, and corrupt-storage fallback are tested.
- **Pointer-lock + fallback**: input layer works with and without pointer lock; fallback path remains usable.
- **UI/component tests**: live settings modal read/write and post-run summary behavior (T-005).
- **Zero-IP asset audit**: automated scan of tracked assets and strings for forbidden copied loldodgegame / League of Legends assets, names, or derivative files; fails loudly on any finding.

## M2 browser E2E strategy
- Browser E2E is deferred to M2 and will use **Playwright** with headless Chromium.
- Baseline M2 flows: load app, right-click move, press `S` to stop, change mouse settings in the live modal and confirm persistence across reload, complete a run and see the post-run summary, and exercise custom-feature slots + dual skillshot mode once approved.
- E2E tests must assert observable state/UI, not merely page load. No E2E script is configured in M0/M1; any Playwright script appears only when M2 tests exist and pass.

## Independent verification
- Every task is checked by an agent that did **not** implement it. Astra verifies T-001 and M1/M2 worker output; workers never verify their own slices.
- The verifier re-runs the stated checks from a clean state and inspects the diff, not just the report.
- The verifier may reject with reasons; rejection returns the task to `In progress` with named gaps.
- Gemini 4 Neon reviews verification evidence before marking a task or milestone done.
- M1 tasks remain blocked until D-001 owner approval is recorded; verification cannot waive the approval gate.

## Test configuration policy
- Do not ship tests that pass without asserting anything.
- Omit unconfigured test scripts from `paseo.json` or make them fail loudly until configured.
- M0 has no test suite yet: `paseo.json` remains `{"scripts": {}}` until T-002 configures passing scripts.
- M1 scripts (added by T-002/T-006): `typecheck` (`tsc --noEmit`), `test` (`vitest run`), `build` (`vite build`), `verify` (all M1 gates + zero-IP audit).
- M2 scripts: Playwright E2E script added only with real passing tests.

## Evidence requirements
For each verification, capture:
- Command(s) run and the environment (OS, Node/npm versions for M1+)
- Result summary (pass/fail counts) and relevant output excerpt
- Diff or commit reference reviewed
- Screenshots or logs for UI/behavioral checks
- Verifier name, date, and verdict

## Release gate
A release needs: owner-approved scope (D-001 Accepted) · acceptance criteria met · independent verification passed for every released task · `python3 scripts/check-plan.py` passing · `verify` suite passing · zero-IP audit passing · no open `Blocked` tasks in released scope · no secrets in the tree · safeguards intact · release notes drafted.

## Regression and security checks
- Regression: Vitest unit/simulation suite, `tsc --noEmit`, Vite production build, zero-IP audit, and (from M2) Playwright E2E must pass before release.
- Security: no credentials in logs or commits; dependency and permission review; no disabled safeguards; `localStorage` handling tolerates corrupt data without breaking the app.

## Sign-off
| Item | Verifier | Date | Verdict | Evidence |
| --- | --- | --- | --- | --- |
| T-001 M0 documentation & plan tailoring | GPT-6.3 Astra (`specialist-engineer`) | Pending | Pending | Attach audit + `check-plan.py` output |
| T-002 M1 project scaffold | GPT-6.3 Astra (`specialist-engineer`) | Pending | Blocked (D-001) | — |
| T-003 M1 simulation engine | GPT-6.3 Astra (`specialist-engineer`) | Pending | Blocked (D-001) | — |
| T-004 M1 input & mouse settings | GPT-6.3 Astra (`specialist-engineer`) | Pending | Blocked (D-001) | — |
| T-005 M1 renderer, HUD & settings UI | GPT-6.3 Astra (`specialist-engineer`) | Pending | Blocked (D-001) | — |
| T-006 M1 automated verification suite | GPT-6.3 Astra (`specialist-engineer`) | Pending | Blocked (D-001) | — |

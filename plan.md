# Plan — DodgeTrainer

Living plan for this project. It is the first file the manager reads at task start and it is refreshed before every handoff or reset. Keep it short: prune and summarize completed items instead of appending. Historical detail belongs in `docs/HANDOFF.md` or `docs/DECISIONS.md`.

Caps (enforced): **120 lines** and **6 KB (6144 bytes)**. Soft warning above **100 lines**. Run `python3 scripts/check-plan.py` to verify.

## Goal

Build DodgeTrainer: an original browser-based skill-dodging and skillshot training game — original characters/models, 5 drills (Skillshot + Dodge Arena, Pure Dodge Survival, S-Key Juke Drill, Blink/Dash Reaction Drill, Barrage Gauntlet), 5 original projectile archetypes, League-style mouse settings + `S` Stop, synthesized Web Audio SFX, pro HUD/telemetry, and 100% original visuals/animations/UI. Owner approved full build 2026-12-15 (D-001).

## Current State

- Phase: Ready for owner playtest
- Approval: APPROVED (D-001, 2026-12-15)
- Milestone: M1/M2 — Playtest Ready (Astra PASS)
- Done and verified:
  - M0 docs tailored (T-001); D-001 Approved; D-002/D-003/D-004 Accepted; `paseo.json` has 5 real scripts (`dev`, `test`, `typecheck`, `build`, `check-plan`).
  - Full M1/M2 playtest build delivered by parallel swarm: pure-TS decoupled engine (`src/engine/`), 4 original characters/models, 5 modes, 5 original projectile archetypes, League-style right-click move + `S` immediate Stop, pointer-lock + fallback mouse settings, customizable hotkeys with conflict swap, synthesized Web Audio SFX, pro HUD/telemetry, Settings drawer, pause/resume.
  - Remediation wave closed all five first-audit findings (`B-01`, `B-02`, `N-01`, `N-02`, `N-03`).
  - **GPT-6.3 Astra final independent verification: PASS — All five findings resolved.** Evidence: `npm run typecheck` exit 0; `npm test` 36/36 passed, 0 skipped (exit 0); `npm run build` exit 0; `python3 scripts/check-plan.py` exit 0; headless Chrome playtest on `localhost:4173` HTTP 200 (app + `/favicon.svg`) with 0 console errors, 0 page errors, 0 404s, 0 external requests — right-click move, `S` immediate Stop, `Q` skillshot, Settings drawer, `Escape` pause/resume, and automatic keybind conflict swap verified PASS; zero copied `loldodgegame`/League IP and zero third-party icons/fonts.
- Blockers: none. Work in progress: none.

## Next Steps

1. Owner playtest: run `npm run dev` → open `http://localhost:5173` (or launch the `dev` script from `paseo.json`).
2. Collect owner feedback on feel, characters/models, drills/modes, settings, and audio.
3. Scope M3 polish/analytics/replay and any custom-feature tweaks via a new `docs/DECISIONS.md` entry after feedback.
4. Keep `plan.md` refreshed and verified with `python3 scripts/check-plan.py` before any handoff/reset.

## Last Updated

- Date: 2026-12-15
- By: DeepSeek V4.1 Flash High (Milestone Wrap-Up Docs Worker, for Gemini 4 Neon)
- Milestone: M1/M2 — Playtest Ready (Astra PASS)
- Reason: Recorded final GPT-6.3 Astra PASS verification, closed remediation, and set phase to Ready for owner playtest.

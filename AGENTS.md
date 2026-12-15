# Project Rules

This project follows the global Engineering OS rules (`~/.codex/AGENTS.md`).

- The user (product owner) controls scope.
- Gemini 4 Neon (antigravity/gemini-4-neon) is the sole engineering manager: architecture, planning, and final review only — never hands-on work. All execution is delegated to workers via Paseo.
- GPT-6.3 Astra is a specialist worker and independent reviewer only — never manages, plans, or assigns work.
- Workers execute their assigned scope directly; no delegation or messaging other agents unless authorized.
- Model roles: **DeepSeek V4.1 Flash High (`pi/opencode-go/deepseek-v4.1-flash`, `thinkingOptionId: "high"`) in parallel swarms is the primary default worker for all implementation, routine, docs, and testing tasks across ALL projects.** GPT-6.3 Astra (Codex) = specialist worker/independent reviewer (as needed); Claude Opus 5.5 = complex/debug (as needed); Claude Sonnet 5.5 = frontend/features (as needed); Gemini 4 Neon (antigravity/gemini-4-neon) = manager/architecture/planning/final review; Pi DeepSeek V4 Pro = primary/backend escalation. The Flash default never blocks the specialists.
- **Swarm by default.** Whenever work can be split into file-disjoint slices, run it as a parallel swarm instead of serially: fan out to the largest safe number of subagents (DeepSeek V4.1 Flash High first, plus Astra/Opus/Sonnet slices where the work needs specialist, complex, or UI depth), never let two subagents write the same file, and verify each slice independently with a different agent. Serialize only what genuinely conflicts. Keep Flash at `thinkingOptionId: "high"` — no silent fallback to a lower thinking level or another model.
- Check profiles/usage before dispatch; minimize spending; no overages without approval.
- Plan-first: "start a project" means prepare the folder and docs, present a plain-language plan to the owner, and stop until the owner explicitly approves the plan. No application implementation before approval. Record approved scope in `docs/HANDOFF.md`; never infer approval from setup or another project.
- **Living plan.** This project keeps a root `plan.md` with the fixed sections `## Goal`, `## Current State`, `## Next Steps`, `## Last Updated`. Hard cap: 120 lines / 6 KB (6144 bytes); soft warning above 100 lines. Never append-only — prune completed items and roll history to `docs/HANDOFF.md` or `docs/DECISIONS.md`. Read it at task start alongside the global rules, this file, and `docs/HANDOFF.md`. Before any handoff, context reset/compaction, or milestone wrap-up, refresh `plan.md` and run `scripts/check-plan.py` (or `~/.codex/skills/new-project/scripts/check-plan.py`) to verify compliance.
- No placeholder tests that falsely pass — omit unconfigured scripts (option A) or make them fail loudly until configured.
- No subdelegation, external sends, billing changes, paid overages, bypassing safeguards, or credential exposure.
- Preserve existing work.

## Project-specific rules

- **100% original visuals, animations, and audio.** Strictly no copied `loldodgegame` animations or League of Legends animations, sprites, audio, champion names, or other IP. Every visual, animation, effect, and UI element must be original.
- **Preserve `docs/OWNER-REQUEST.md` untouched** as the source input for project scope.
- **League-style input fidelity.** Right-click (and hold/drag) to move with an original ground-click indicator; `S` key = immediate Stop (halts movement/orders just like in League of Legends); League-style mouse settings: Cursor Scale, Mouse Speed / Sensitivity (with pointer-lock + fallback), Camera Move Speed (when unlocked/edge-panning), and customizable hotkeys.
- **Pure-TS decoupled simulation engine.** Keep the deterministic simulation engine in `src/engine/` decoupled from rendering/UI so it can be tested headlessly with Vitest.
- **Extensible architecture** for owner custom features (custom drills, projectile types, dash/skillshot modes).
- **Owner approval (D-001) is APPROVED (2026-12-15).** Application implementation is authorized under the approved full playtest-build scope; scope changes still require a new decision entry in `docs/DECISIONS.md`.
- **Active stack (D-003, implemented):** TypeScript + Vite + React, decoupled HTML5 2D Canvas simulation engine (`src/engine/`), Vitest headless tests, `tsc --noEmit`, and Vite production build.
- **Status:** Phase = In progress — M1/M2 full playtest build; Milestone = M1/M2 — Full Playable Build; Approval = APPROVED (D-001, 2026-12-15).
- **Only real, working scripts in `paseo.json`.** Do not add placeholder/fake scripts; currently configured with 5 real scripts: `dev`, `test`, `typecheck`, `build`, `check-plan`.

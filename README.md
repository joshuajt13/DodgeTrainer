# DodgeTrainer

> Engineering OS v1.0 project. Never invent project facts — if something is unknown, write `TBD` and log it as an open question in `docs/HANDOFF.md`.

## What this is
DodgeTrainer is an original, browser-based skill-dodging and skillshot training game inspired by the feel of `loldodgegame.com/skillshot/`, built for players who want to practice dodging skillshots and reacting to telegraphed threats. It delivers League-style input fidelity — right-click (and hold/drag) to move, `S` to immediately Stop, and League-style mouse settings (cursor scale, mouse speed/sensitivity, camera move speed, customizable hotkeys) — while remaining 100% original in visuals, animations, audio, and effects. The architecture is designed for clean extensibility so the owner's custom features (drills, projectile types, dash/skillshot modes) can be added later.

## Status
- Phase: Plan awaiting owner approval
- Milestone: M0 — plan approval
- Approval: PENDING (D-001) — implementation is strictly blocked until explicit owner approval
- Approved scope: none yet — see `docs/HANDOFF.md`
- Product owner: Josh (Owner)
- Manager: Gemini 4 Neon — architecture, planning, final review; delegates **all** execution via Paseo
- Workers: execute only their assigned scope; no subdelegation

### Proposed stack (M1+, awaiting owner approval)
- TypeScript + Vite + React
- Decoupled HTML5 2D Canvas simulation engine (`src/engine/`) for deterministic, headless tests
- Vitest for headless unit/simulation tests; `tsc --noEmit` for type checks

## Startup checks (every agent, every session)
1. Read `~/.codex/AGENTS.md` (global Engineering OS rules).
2. Read this repository's `AGENTS.md` (project rules).
3. Read `docs/HANDOFF.md` — current state, approval status, next action.
4. Read `plan.md` — the short living plan.
5. Confirm your assignment exists in `docs/TASKS.md` with scope, acceptance criteria, and a named verification agent.
6. Confirm no credentials are needed beyond referenced environment variable names. Stop and escalate if a secret would be exposed.

## Documents
| File | Purpose |
| --- | --- |
| `docs/OWNER-REQUEST.md` | Verbatim owner request and key constraints (source input — do not modify) |
| `plan.md` | Short living plan (fixed H2 sections, 120-line / 6 KB caps) |
| `docs/PRODUCT.md` | Problem, users, value, scope boundaries, success metrics |
| `docs/ARCHITECTURE.md` | System shape, components, interfaces, constraints, risks |
| `docs/ROADMAP.md` | Milestones, releases, sequencing, deferrals |
| `docs/DECISIONS.md` | Decision records (including owner scope approvals) |
| `docs/TASKS.md` | Task assignments, parallel ownership, dependencies, acceptance, evidence |
| `docs/TESTING.md` | Test strategy, independent verification, evidence, release gates |
| `docs/HANDOFF.md` | Live state, approval gate, blockers, releases, agent handoffs |

## Plan-first rule
"Start a project" means prepare the folder and these documents, present a plain-language plan to the owner, and **stop**. No application implementation before the owner explicitly approves. Approval is recorded in `docs/HANDOFF.md` and `docs/DECISIONS.md` (D-001); it is never inferred from setup, silence, or another project.

## Ground rules
- The owner controls scope. Anything outside `docs/PRODUCT.md` in-scope section needs owner approval first.
- **100% original visuals/animations/audio**: strictly no copied `loldodgegame` or League of Legends animations, sprites, audio, champion names, or other IP.
- Preserve `docs/OWNER-REQUEST.md` untouched as source input.
- Gemini 4 Neon plans and reviews; execution is delegated to workers through Paseo. Astra is a specialist worker and independent reviewer only.
- Workers stay inside their assigned task, report evidence, and do not message other agents or external parties.
- Preserve existing work; never overwrite files without explicit approval.
- No subdelegation, external sends, billing changes, paid overages, bypassing safeguards, or credential exposure.
- No placeholder tests that falsely pass — omit unconfigured scripts or make them fail loudly until configured.

## Quick start
```sh
# Verify the living plan satisfies Engineering OS limits:
python3 scripts/check-plan.py

# Or via the Paseo script alias:
#   paseo.json → "check-plan": "python3 scripts/check-plan.py"

# M0 gate: do NOT start application implementation until the owner approves the plan (D-001).
# After approval: M1 scaffolding (TypeScript + Vite + React + decoupled canvas engine).
```

# Roadmap Contract & Project Discovery

Reference guide for `plan-roadmap-milestone`.

## 1. Expected `ROADMAP.md` Structure

The workflow expects a Markdown roadmap file (typically `ROADMAP.md` at the
repository root, or whichever file the user references with `@<path>`) with:

1. **Status Legend** using three checkbox states:
   - `[ ]` Planned
   - `[~]` In Progress
   - `[x]` Shipped (optionally annotated with `*(vX.Y.Z)*`)
2. **Numbered Milestone Headings** at level 2 (`##`):
   ```markdown
   ## 1. Milestone Title *(Next Up)*

   - `[ ]` **Capability Name**
     - **Target layers:** `layer-a`, `layer-b`   *(optional)*
     - **Scope:** Concrete behavioural scope and acceptance criteria.
   ```
3. **Optional Architecture Layers** section mapping layer names to repository
   paths or local skills.

Minor formatting variations (such as `## Milestone 1: ...`, `- [ ]` without
backticks around the checkbox, or omitting `Target layers`) should be accepted
gracefully as long as milestone `<n>` is unambiguous.

## 2. Generic Project Discovery Checklist

Before drafting a plan in an unfamiliar repository, inspect only what exists:

| Signal | Where to look | What to extract |
|---|---|---|
| Agent & contributor rules | `AGENTS.md`, `GEMINI.md`, `CLAUDE.md`, `CONTRIBUTING.md` | Hard invariants, forbidden patterns, coding/comment conventions, spelling rules, commit/release conventions. |
| Architecture & design docs | `README.md`, `docs/*.md`, `ARCHITECTURE.md`, `BRANDING.md` | System boundaries, concurrency/threading model, config/data schemas, UI tokens, doc-ownership rules. |
| Local project skills | `.agents/skills/*/SKILL.md`, `.agents/plugins/*/skills/*/SKILL.md` | Layer-specific invariants, verification scripts, preview/smoke helpers. |
| CI & verification commands | `.github/workflows/*.yml`, `Makefile`, `justfile`, `package.json`, `Cargo.toml`, `pyproject.toml`, `go.mod` | Exact format, lint, type-check, unit test, integration/E2E test, and build commands so phase and final verification match CI. |
| Git state | `git status --short`, `git branch --show-current`, `git log -n 5 --oneline` | Active branch conventions (e.g. `develop` vs `main`), existing uncommitted changes (never clobber unrelated work). |

## 3. Scaffolding a Missing `ROADMAP.md`

If the user has no `ROADMAP.md` yet and agrees to scaffold one:

1. Copy the structure of [templates/ROADMAP.md](../../../templates/ROADMAP.md)
   into `ROADMAP.md` at the repository root.
2. Populate **Architecture Layers** from the repository's actual top-level
   structure.
3. Populate Milestone `## 1.` (and any subsequent milestones) using the goals
   provided by the user — keep every unstarted item marked `[ ]`.
4. Confirm the drafted `ROADMAP.md` with the user before entering Step 1 of
   `plan-roadmap-milestone`.

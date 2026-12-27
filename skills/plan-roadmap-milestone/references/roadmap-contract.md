# Roadmap Contract & Project Discovery

Reference guide for `plan-roadmap-milestone`.

## 1. Expected `ROADMAP.md` Structure

The workflow expects a Markdown roadmap file resolved via
[overlay-contract.md](../../configure-project-skills/references/overlay-contract.md)
(explicit `@<path>` in the prompt, otherwise the path configured in
`.agents/project-skills/config.md`, otherwise `ROADMAP.md` or `roadmap.md` at
the repository root) with:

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
| Project overlays (Tier 1) | `.agents/project-skills/config.md`, `plan.md`, and (for phase/final reviews) `review.md` (see [overlay-contract.md](../../configure-project-skills/references/overlay-contract.md)) | Custom roadmap path, canonical check commands, branch/copy rules, layer-to-doc/skill mappings, domain planning/review invariants, conditional audit triggers, and per-phase vs milestone QA hooks. |
| Agent & contributor rules | `AGENTS.md`, `GEMINI.md`, `CLAUDE.md`, `CONTRIBUTING.md` | Hard invariants, forbidden patterns, coding/comment conventions, spelling rules, commit/release conventions. |
| Architecture & design docs | `README.md`, `docs/*.md`, `ARCHITECTURE.md`, `BRANDING.md` | System boundaries, concurrency/threading model, config/data schemas, UI tokens, doc-ownership rules. |
| Local project skills (Tier 1 companions / Tier 2 fallback) | `.agents/skills/*/SKILL.md`, `.agents/skills.json`, provider-specific skill directories (`.claude/skills/`, `.cursor/skills/`, `.codex/skills/`, `.gemini/skills/`, `.github/skills/`), legacy `.agent/` / `_agents/`, workspace plugins under `.agents/plugins/` (excluding `project-skills` itself and installed copies of its bundled skills) | Layer-specific invariants, domain audit checklists, verification scripts, and QA/smoke helpers (formalise into overlays with [configure-project-skills](../../configure-project-skills/SKILL.md)). |
| CI & verification commands | `.github/workflows/*.yml`, `Makefile`, `justfile`, `package.json`, `Cargo.toml`, `pyproject.toml`, `go.mod` | Exact format, lint, type-check, unit test, integration/E2E test, and build commands so phase and final verification match CI. |
| Git state | `git status --short`, `git branch --show-current`, `git log -n 5 --oneline` | Active branch conventions (e.g. `develop` vs `main`), existing uncommitted changes (never clobber unrelated work). |

## 3. Scaffolding or Auditing `ROADMAP.md`

Delegate scaffolding a missing `ROADMAP.md` or auditing/aligning a
non-conforming roadmap to the bundled
[init-roadmap](../../init-roadmap/SKILL.md) skill, which:

1. Discovers real repository metadata and layers without writing placeholder
   boilerplate, starting from
   [init-roadmap/assets/ROADMAP.md](../../init-roadmap/assets/ROADMAP.md).
2. Audits existing roadmaps strictly read-only first against this contract and
   proposes minimal structural edits without silently rewriting project scope.
3. Confirms the drafted or aligned `ROADMAP.md` with the user before writing it
   and before entering Step 1 of `plan-roadmap-milestone`.

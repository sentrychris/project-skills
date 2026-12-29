---
name: configure-project-skills
description: >-
  Inspect a repository's docs, CI checks, roadmap path, and existing local
  skills read-only, then scaffold, audit, or migrate optional per-workflow
  overlays under `.agents/project-skills/` (`config.md`, `review.md`,
  `plan.md`, `release.md`) behind an explicit approval gate. Use whenever the
  user runs `/configure-project-skills`, asks to adapt `project-skills` to a
  project's conventions, or wants to wire or migrate project-specific skills
  alongside `project-skills`.
---

# Configure Project-Specific Overlays

Adapt `project-skills` cleanly to a repository's domain invariants, custom
roadmap location, verification runbooks, and project-specific skills using
lazy-loaded per-workflow overlays under `.agents/project-skills/`.

Read [references/overlay-contract.md](./references/overlay-contract.md) for the
canonical overlay layout, precedence rules, skill classification rubric, and
audit report template.

## Core Safeguards

- **Read-only discovery and audit first.** Never create, modify, overwrite, or
  delete any file until you present the classification and exact proposed
  changes and receive explicit user approval.
- **Never retire or modify existing local skills silently.** When overlapping
  local skills exist (under `.agents/skills/` or provider-specific skill
  directories), present **Extract & Retire (Recommended)** versus **Bridge
  (Multi-agent)** clearly and wait for the user's choice before touching or
  removing any existing skill. Never propose retiring unmodified installed
  copies of `project-skills`'s own bundled skills.
- **Never write unfilled template placeholders** into `.agents/project-skills/*.md`
  and never create empty boilerplate overlay files that add no project-specific
  value.
- **Preserve core safety contracts.** Never place instructions in an overlay
  that weaken `review-changes`'s read-only guarantee, bypass approval gates or
  `ship-milestones` pre-flight/protected-branch checks, auto-enable unattended
  execution, put mutating commands under `CI Watch & Status Commands`, or
  auto-commit, auto-tag, auto-publish, or auto-push.
- **Stay strictly project-agnostic.** Discover real commands, docs, layers,
  roadmap paths, and local skills directly from the repository.
- **Do not commit or push** changes unless the user explicitly asks.

## Procedure

### 1. Inspect Repository & Classify Local Skills (Read-Only)

1. Inspect workspace and Git state:
   - When inside a Git repository, check `git status --short` and
     `git branch --show-current` (degrade gracefully outside Git). Never
     clobber unrelated uncommitted work.
2. Inspect existing repository context:
   - Agent and contributor guides (`AGENTS.md`, `GEMINI.md`, `CLAUDE.md`,
     `CONTRIBUTING.md`, `RELEASING.md`, `README.md`).
   - Architecture or design docs (`docs/` or root design guides) and existing
     roadmap files (check root `ROADMAP.md` / `roadmap.md` and common doc paths
     such as `docs/ROADMAP.md` or paths cited in `AGENTS.md`).
   - CI workflows, build scripts, and project manifests (to extract real
     format, lint, type-check, test, build, and release steps).
   - Existing `.agents/project-skills/` files (if any).
   - Local skills under `.agents/skills/*/SKILL.md`, `.agents/skills.json`
     entries, provider-specific local skill directories (`.claude/skills/`,
     `.cursor/skills/`, `.codex/skills/`, `.gemini/skills/`, `.github/skills/`),
     legacy `.agent/` / `_agents/` skill directories, and any workspace plugins
     under `.agents/plugins/` (excluding `project-skills` itself and unmodified
     installed copies of `project-skills`'s own bundled skills). Flag
     overlapping skills inside third-party plugins rather than editing or
     retiring files inside plugin trees.
3. Classify every discovered local skill using the rubric in
   [references/overlay-contract.md](./references/overlay-contract.md):
   - **Overlapping workflow skills** (duplicating `init-roadmap`,
     `plan-roadmap-milestone`, `review-changes`, `prepare-release`,
     `content-formatting`, or `ship-milestones`).
   - **Companion / hook skills** (distinct domain audits, smoke/QA runbooks,
     screenshot/media capture, deployment, or downstream sync skills).
   - **Unrelated standalone skills** (ops, debugging, or specialised workflows
     outside the core lifecycle).
4. Select the workflow mode:
   - **`.agents/project-skills/` already exists with at least one overlay
     file** (and the user is not asking only to add a specific missing overlay
     file) → proceed to **Mode B (Audit & Update)**.
   - **`.agents/project-skills/` does not exist or is empty** (or the user
     asked to scaffold a missing overlay file):
     - If the user explicitly asked only to **audit** existing overlays, report
       that no overlays exist yet under `.agents/project-skills/` and offer to
       switch to **Mode A (Scaffold / Migrate)** rather than creating files
       unprompted.
     - Otherwise proceed to **Mode A (Scaffold / Migrate)**.

### Mode A: Scaffold or Migrate Project Overlays

1. Decide which per-workflow files are genuinely warranted for this repository
   (starting from the templates in
   [config.md](./assets/project-skills/config.md),
   [review.md](./assets/project-skills/review.md),
   [plan.md](./assets/project-skills/plan.md), and
   [release.md](./assets/project-skills/release.md)):
   - **`config.md`**: Include when the repository has a non-root roadmap path
     (for example `docs/ROADMAP.md`), non-default branch or integration-branch
     conventions, canonical verification commands, optional read-only CI
     watch/status commands, or style rules worth centralising.
   - **`review.md`**: Include when the repository has subsystem-specific review
     lenses, path-triggered companion audit skills, or domain verification gaps
     beyond generic code review.
   - **`plan.md`**: Include when the repository has layer-to-doc/skill mappings,
     architectural planning constraints, or per-phase vs milestone QA hooks.
   - **`release.md`**: Include when the repository has specific release
     branch/PR flows, artefact/packaging rules, recurring release-notes
     callouts, or pre-tag/post-release companion skills.
   - Omit any overlay file that would only repeat generic defaults. If no
     overlay file adds genuine project-specific value beyond repository
     defaults, explain why and stop cleanly without creating an empty
     `.agents/project-skills/` directory.
2. Handle classified local skills cleanly:
   - **Overlapping workflow skills:** Recommend **Extract & Retire** by default
     (move unique domain lenses/rules into
     `.agents/project-skills/{config,review,plan,release}.md` and retire the
     redundant wrapper skill to avoid trigger collisions and conflicting
     contracts, checking `AGENTS.md`, `README.md`, CI, and other skills for
     references to clean up in the same proposal). Explicitly offer **Bridge**
     as an alternative if the repository is also used by coding agents that do
     not load `project-skills` (keeping a single source of truth so rules do
     not drift). If a repo-authored local skill shares the exact `name` of a
     bundled `project-skills` skill (distinct from an installed copy of
     `project-skills` itself), note that workspace skills shadow plugins — so
     **Extract & Retire** (or renaming the bridged local skill) is required for
     `project-skills` to remain invokable.
   - **Companion / hook skills:** Keep them untouched as standalone skills in
     their local skill directory (such as `.agents/skills/` or
     `.claude/skills/`) and wire them into `review.md`, `plan.md`, and/or
     `release.md` with concrete trigger conditions.
   - **Unrelated standalone skills:** Leave completely untouched.
3. Draft lean, real-context overlay content:
   - Ground every invariant, command, path, and trigger in verified repository
     files — zero placeholders, zero fabricated checks.
   - Cross-reference `AGENTS.md` or existing docs instead of copy-pasting long
     guides.
   - Ensure every repo-local path is a verified portable forward-slash relative
     path inside the repository, and refer to plugin-bundled skills (such as
     `content-formatting`) and machine-global skills by skill name rather than
     machine-local or install-specific paths.
   - Ensure `review.md` contains no directives to edit files or run build,
     test, format, or mutating commands (place build/live/environment checks
     under **Domain Verification Gaps to Flag**).
4. Present the complete proposal and **wait for explicit user approval**:
   - Local skill classification table (and explicit choice between **Extract &
     Retire** vs **Bridge** if overlapping skills were found).
   - Exact files to create under `.agents/project-skills/` with their drafted
     contents.
   - Any proposed skill retirements, bridge updates, or optional `AGENTS.md`
     pointer updates (never edit `AGENTS.md` unless approved).
5. Apply approved changes and verify:
   - Write only the approved files (and retire/update existing local skills
     only as explicitly approved).
   - Run every check in the **Overlay Audit Rubric** in
     [references/overlay-contract.md](./references/overlay-contract.md) against
     the written `.agents/project-skills/*.md` files to verify `PASS` (zero
     placeholders, valid portable paths, no safety-contract conflicts).
   - When inside a Git repository, run `git status --short` to confirm only the
     intended files changed.

### Mode B: Audit & Update Existing Overlays

1. Inspect every file under `.agents/project-skills/` strictly **read-only**
   against the **Overlay Audit Rubric** in
   [references/overlay-contract.md](./references/overlay-contract.md),
   cross-checking against current `AGENTS.md`, CI workflows, roadmap location,
   and local skill directories (`.agents/skills/*` and any provider-specific
   skill directories).
2. Deliver the structured audit report using the template in
   [references/overlay-contract.md](./references/overlay-contract.md),
   separating **Contract Violations**, **Advisory Hygiene**, and the **Local
   Skill Classification Summary**.
3. If the verdict is `PASS` and no edits or additions were requested, stop
   cleanly without modifying any files.
4. If the verdict is `NEEDS ALIGNMENT` (or the user asks to apply advisory
   updates, add another workflow overlay, or migrate newly discovered local
   skills):
   - Propose minimal, targeted edits preserving existing author intent and
     wording (and explicitly confirm **Extract & Retire** vs **Bridge** — plus
     exact name-collision handling — for any newly overlapping skills).
   - **Wait for explicit user approval** before editing or retiring any files.
5. After applying approved edits, re-audit `.agents/project-skills/` to confirm
   `PASS` and check `git status --short` (in Git repos) to ensure only intended
   changes were made.

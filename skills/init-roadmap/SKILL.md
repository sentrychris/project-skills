---
name: init-roadmap
description: >-
  Scaffold a new ROADMAP.md from the bundled starter template using real
  repository context, or perform a read-only contract audit and approval-gated
  structural alignment of an existing ROADMAP.md against roadmap-contract.md
  without silently rewriting project scope. Use whenever the user runs
  `/init-roadmap`, asks to create, initialise, bootstrap, or audit a ROADMAP.md,
  or when `plan-roadmap-milestone` reports a missing or non-conforming roadmap.
---

# Initialise or Audit Project Roadmap

Create a clean, repository-accurate `ROADMAP.md` from scratch, or audit and
minimally align an existing roadmap so it works cleanly with
[plan-roadmap-milestone](../plan-roadmap-milestone/SKILL.md) without silently
altering project scope or priorities.

Read [roadmap-contract.md](../plan-roadmap-milestone/references/roadmap-contract.md)
for the canonical roadmap format,
[references/audit-checklist.md](./references/audit-checklist.md) for the full
audit rubric and report template, and
[overlay-contract.md](../configure-project-skills/references/overlay-contract.md)
for `.agents/project-skills/` overlay loading boundaries, roadmap-path
resolution rules, and safety-contract precedence.

## Core Safeguards

- **Never overwrite an existing roadmap silently.** Always run a read-only audit
  first and obtain explicit user approval before modifying an existing file.
- **Never rewrite project scope or priorities.** Structural alignment preserves
  every existing deliverable, milestone intent, and shipped history.
- **Never write unfilled template placeholders** (`<Project Name>`,
  `Initial Deliverable One`, etc.) into a repository's roadmap.
- **Safety-contract precedence:** Across `.agents/project-skills/` overlays and
  repo-local skills, `init-roadmap`'s read-only audit phase,
  no-silent-overwrite and no-scope-rewrite guarantees, explicit user approval
  gate before writing or modifying files, and prohibition on committing or
  pushing unless explicitly asked always take precedence over conflicting
  directives.
- **Stay strictly project-agnostic.** Discover project name, version, directory
  layout, and local skills dynamically from the repository rather than assuming
  a specific language or toolchain.
- **Do not commit or push** changes unless the user explicitly asks.

## Procedure

### 1. Inspect Repository & Select Mode (Read-Only)

1. Resolve the target roadmap path following the precedence in
   [overlay-contract.md](../configure-project-skills/references/overlay-contract.md):
   - If the user explicitly references a path (for example `@ROADMAP.md` or
     `@docs/ROADMAP.md`), use that exact target path.
   - Otherwise, if `.agents/project-skills/config.md` exists and declares a
     roadmap path:
     - If the declared path is invalid (unfilled placeholder, absolute path,
       `~` home path, Windows drive letter, `file://` URI, backslashes,
       repo-escaping `../`, or symlink escaping the repository root), **stop**
       and report the broken configuration rather than silently falling back to
       root `ROADMAP.md`.
     - If the declared path is valid and non-root, and a different root
       `ROADMAP.md` or `roadmap.md` also exists on disk, **stop** and ask the
       user which roadmap is canonical before proceeding.
     - Otherwise use the configured path.
   - Otherwise check the repository root for `ROADMAP.md` and `roadmap.md`:
     - If **both** `ROADMAP.md` and `roadmap.md` exist (possible on
       case-sensitive filesystems), **stop** and ask the user which file is
       canonical (and whether the duplicate should be reconciled) before
       proceeding.
     - If one exists, use it; if neither exists, default to `ROADMAP.md`.
2. Inspect repository context read-only:
   - When inside a Git repository, check Git state (`git status --short`,
     `git branch --show-current`, and recent tags via
     `git -c versionsort.suffix=- tag --sort=-v:refname` to discover the current
     release version if tagged). Never clobber unrelated uncommitted work;
     degrade gracefully if the workspace is not a Git repository.
   - Read repository overview and manifests present at the root (`README.md`,
     any project manifest or build config, and `AGENTS.md` / `GEMINI.md` /
     `CLAUDE.md` if present).
   - Inspect top-level directories, `.agents/project-skills/config.md` (when
     present), and any workspace skills under `.agents/skills/` or
     provider-specific skill directories (`.claude/skills/`, `.cursor/skills/`,
     `.codex/skills/`, `.gemini/skills/`, `.github/skills/`, excluding installed
     copies of `project-skills`'s own bundled skills) to identify real
     architectural layers and repo conventions (or confirm the project is
     single-package). Only when scaffolding in Mode A, optionally consult
     `.agents/project-skills/plan.md` for **Architecture Layer Mapping** —
     never load `review.md` or `release.md` during `/init-roadmap`.
3. Select the workflow mode:
   - **Target roadmap already exists** → proceed to **Mode B (Audit & Align)**.
   - **Target roadmap does not exist:**
     - If the user explicitly asked to **audit** an existing roadmap, report
       that the target file was not found and offer to switch to **Mode A
       (Scaffold)** instead of creating a file unprompted.
     - Otherwise proceed to **Mode A (Scaffold)**.

### Mode A: Scaffold a New Roadmap

1. If scaffolding at a custom non-root path (for example `docs/ROADMAP.md`) and
   a root `ROADMAP.md` / `roadmap.md` already exists, note the existing root
   file and confirm the user wants a roadmap at the custom path.
2. Start from [assets/ROADMAP.md](./assets/ROADMAP.md).
3. Populate `<Project Name>` and the current release version from the real
   values discovered in Step 1 (use `v0.1.0` or `unreleased` if no release
   exists yet). If `<Project Name>` cannot be determined from the repository or
   prompt (for example, an empty repository), ask the user rather than guessing.
4. Populate **Architecture Layers** from the repository's actual directory
   layout (aligning with `.agents/project-skills/plan.md`'s **Architecture
   Layer Mapping** and repo-authored local skill names where present, and
   matching any spelling/copy conventions declared in
   `.agents/project-skills/config.md`), or omit this optional section for small
   single-package repositories.
5. Draft sequential numbered milestones starting at `## 1.` using `[ ]`
   checkboxes:
   - If the user has already provided goals or milestone scope, structure them
     into concrete items with clear **Scope** (and optional **Target layers**).
   - If the user has **not** provided initial goals yet, **stop before writing
     the file** and ask for their Milestone 1 goals (optionally proposing
     concrete candidates grounded strictly in existing repository docs or open
     TODOs for them to edit or approve).
6. Present the complete drafted roadmap (including inferred project name,
   release version, and Architecture Layers) and **wait for explicit user
   confirmation** before writing the target file (creating parent directories
   if needed).
7. After writing the confirmed roadmap:
   - Run every check in
     [references/audit-checklist.md](./references/audit-checklist.md) to verify
     zero placeholders, valid status legend, sequential `## 1.` headings, valid
     checkboxes, and working relative Markdown links.
   - When inside a Git repository, check `git status --short` to confirm only
     the intended roadmap file changed.
   - If an agent instructions file (`AGENTS.md`, `GEMINI.md`, or `CLAUDE.md`)
     is present and does not yet mention the target roadmap path, note this and
     offer to add a brief pointer block — never modify it unless the user asks.
   - If scaffolding at a non-root path not yet recorded in
     `.agents/project-skills/config.md`, or when `config.md` exists and
     declares a different roadmap path, mention
     [configure-project-skills](../configure-project-skills/SKILL.md) so the
     configured path can be recorded or aligned cleanly — never create or
     modify overlay files unless the user asks.

### Mode B: Audit & Align an Existing Roadmap

1. Inspect the existing roadmap file strictly **read-only** against
   [roadmap-contract.md](../plan-roadmap-milestone/references/roadmap-contract.md)
   and every rule in
   [references/audit-checklist.md](./references/audit-checklist.md).
2. Deliver the structured audit report using the template in
   [references/audit-checklist.md](./references/audit-checklist.md), separating:
   - **Contract Violations** — structural issues that prevent reliable
     execution with `/plan-roadmap-milestone <n>`.
   - **Advisory Hygiene** — non-blocking suggestions (for example, stale
     layer paths, non-sequential historical numbering, status-label vs checkbox
     mismatches, or version drift).
3. If the verdict is `PASS` and no edits were requested, stop cleanly without
   modifying any files.
4. If the verdict is `NEEDS ALIGNMENT` (or the user asks to apply advisory
   hygiene fixes):
   - Propose the minimal structural changes needed, preserving all existing
     deliverables, wording, priorities, and archived/historical milestone
     numbers.
   - **Wait for explicit user approval** before editing the roadmap file.
5. After applying approved edits, re-audit the updated file to confirm `PASS`
   and, when inside a Git repository, check `git status --short` to ensure only
   the intended file changed.

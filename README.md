# Project Skills

A reusable [Antigravity](https://antigravity.google) plugin repository that brings a structured **roadmap init → phased plan → build → read-only review → verify → release prep** workflow into any fresh software repository.

## What's Included

| Path | Purpose |
|---|---|
| `plugin.json` | Native Antigravity plugin manifest (`project-skills`). |
| `assets/logo.svg` | Square geometric plugin icon referenced by `plugin.json`. |
| `skills/init-roadmap/` | Scaffolds a new `ROADMAP.md` from `templates/ROADMAP.md` using real repository context, or runs a strictly read-only contract audit and approval-gated structural alignment of an existing roadmap (`/init-roadmap`). |
| `skills/plan-roadmap-milestone/` | Plans and executes a numbered milestone from `ROADMAP.md` (triggered by `/plan @ROADMAP.md <n>` or `/plan-roadmap-milestone <n>`), with an approval-gated phased plan, per-phase read-only review/fix/re-review loops, and final milestone verification. |
| `skills/review-changes/` | Strictly **read-only** code, diff, branch, and milestone review skill using a **Blockers / Warnings / Suggestions / Nits** rubric (`/review-changes`). Never edits files or mutates repository state. |
| `skills/prepare-release/` | Turns completed roadmap milestones and Git history into approval-gated release notes, changelog entries, version-bump checklists, and `ROADMAP.md` updates while respecting each repository's own release process (`/prepare-release`). Never commits, tags, publishes, or pushes unless asked. |
| `skills/configure-project-skills/` | Inspects a repository's docs, CI checks, roadmap path, and existing local skills read-only, then scaffolds, audits, or migrates optional per-workflow overlays under `.agents/project-skills/` behind an approval gate (`/configure-project-skills`). |
| `templates/ROADMAP.md` | Starter `ROADMAP.md` template compatible with the milestone workflow. |
| `templates/project-skills/` | Starter per-workflow overlay templates (`config.md`, `review.md`, `plan.md`, `release.md`) for tailoring `project-skills` to a repository's domain invariants and companion skills. |
| `LICENSE` | MIT licence. |

## For AI Agents (Automated Integration)

If you are using an AI coding agent in a fresh or existing repository, point it
directly at [AGENTS.md](https://github.com/sentrychris/project-skills/blob/main/AGENTS.md):

```text
Follow https://github.com/sentrychris/project-skills/blob/main/AGENTS.md to integrate project-skills into this repository.
```

The onboarding checklist in `AGENTS.md` guides the agent to inspect existing
`.agents/` customisations and classify local skills, add the plugin cleanly,
bootstrap or align `ROADMAP.md` without placeholder boilerplate, optionally
configure per-workflow `.agents/project-skills/` overlays via
`/configure-project-skills`, wire a concise pointer into the project's
`AGENTS.md`, and verify the setup.

## Pulling Into a Fresh Project

Because `plugin.json` sits at the repository root, Antigravity discovers the bundled skills automatically whenever this repo lives under `.agents/plugins/` in a workspace or `~/.gemini/config/plugins/` globally.

> **Branches (`main` vs `dist`):** Always track the **`dist`** branch in consuming repositories. `main` is the development branch (containing this repository's own `ROADMAP.md`, `AGENTS.md`, `CHANGELOG.md`, CI workflows, and validation scripts), whereas `dist` is automatically published from `main` with **only** the runtime plugin payload (`plugin.json`, `LICENSE`, `README.md`, `assets/`, `skills/`, `templates/`), keeping consuming repositories free of dev-only files.

### Option 1: Per-project Git submodule (recommended for shared repos)

```sh
# HTTPS (recommended for public/team repos and keyless clones)
git submodule add -b dist https://github.com/sentrychris/project-skills.git .agents/plugins/project-skills

# Or SSH (for personal SSH-authenticated setups)
git submodule add -b dist git@github.com:sentrychris/project-skills.git .agents/plugins/project-skills
```

To pull updates later (automatically tracks the `dist` branch recorded in `.gitmodules`):

```sh
git submodule update --remote .agents/plugins/project-skills
```

When cloning a project that uses this submodule:

```sh
git clone --recurse-submodules <your-project-repo>
```

### Option 2: Per-project Git subtree (no submodule step on clone)

```sh
git subtree add --prefix .agents/plugins/project-skills https://github.com/sentrychris/project-skills.git dist --squash
```

To pull updates later:

```sh
git subtree pull --prefix .agents/plugins/project-skills https://github.com/sentrychris/project-skills.git dist --squash
```

### Option 3: Machine-global plugin (available in every fresh project)

```sh
# macOS / Linux
git clone --branch dist https://github.com/sentrychris/project-skills.git ~/.gemini/config/plugins/project-skills

# Windows (PowerShell)
git clone --branch dist https://github.com/sentrychris/project-skills.git "$env:USERPROFILE\.gemini\config\plugins\project-skills"
```

## Requirement: `ROADMAP.md`

The milestone workflow requires a `ROADMAP.md` (or `roadmap.md`) in the target project with numbered milestone headings (`## 1. ...`, `## 2. ...`) and checkbox items (`[ ]`, `[~]`, `[x]`).

Copy the starter template into any new repository:

```sh
# From a project using Option 1 or Option 2
cp .agents/plugins/project-skills/templates/ROADMAP.md ./ROADMAP.md
```

Run `/init-roadmap` to scaffold a `ROADMAP.md` interactively from `templates/ROADMAP.md` when one does not exist yet, or to audit an existing roadmap against the contract. `plan-roadmap-milestone` also stops before writing any code if `ROADMAP.md` is missing or non-conforming and offers to run `init-roadmap`. Repositories that keep their roadmap at a non-root path (such as `docs/ROADMAP.md`) can record it once in `.agents/project-skills/config.md` via `/configure-project-skills`.

## Usage

### Initialise or audit a roadmap

```text
/init-roadmap
/init-roadmap @docs/ROADMAP.md
```

- When no roadmap exists yet, inspects the repository and drafts a clean `ROADMAP.md` from `templates/ROADMAP.md` with real metadata and layers (never writing unfilled placeholder text), waiting for your confirmation before writing.
- When a roadmap already exists, performs a strictly **read-only** contract audit (`PASS` / `NEEDS ALIGNMENT`) and asks for approval before making minimal structural fixes without silently rewriting scope.

### Plan and build a milestone

```text
/plan @ROADMAP.md 1
```

(Also works with `/plan @roadmap.md <n>` or `/plan-roadmap-milestone <n>`.)

The agent will:

1. Verify `ROADMAP.md` exists and read Milestone `<n>` along with your project's own `AGENTS.md`, docs, local skills, and CI checks.
2. Produce an approval-gated phased implementation plan and wait for your sign-off before editing files.
3. Implement one phase at a time, running a **read-only review** (`review-changes`, preferring a read-only `research` subagent) after each phase, fixing findings, and re-reviewing until clean.
4. Perform a final holistic read-only review across the full milestone and run the project's verification suite.

### Run a standalone read-only review

```text
/review-changes
/review-changes main..HEAD
/review-changes PR #42
```

The reviewer strictly inspects diffs, surrounding context, project invariants, tests, and docs without modifying any files, returning an actionable verdict and findings grouped by **Blockers**, **Warnings**, **Suggestions**, and **Nits**.

### Configure project-specific overlays & companion skills

```text
/configure-project-skills
```

- Inspects your repository's `AGENTS.md`, design docs, CI checks, roadmap path, and existing `.agents/skills/*` read-only, then scaffolds, audits, or updates optional, lazy-loaded per-workflow overlays under `.agents/project-skills/` (`config.md`, `review.md`, `plan.md`, `release.md`) behind an explicit approval gate.
- Classifies existing local skills into **overlapping workflow skills** (recommending **Extract & Retire** by default to avoid trigger collisions, with **Bridge** offered for multi-agent repositories), **companion hook skills** (kept standalone in `.agents/skills/` and wired via conditional triggers), and **unrelated standalone skills** (left untouched).
- All core workflows load `.agents/project-skills/*.md` automatically (with zero-config fallback discovery of local `.agents/skills/*`), propagate `review.md` and triggered companion audit skills into read-only review subagents, and keep `project-skills`'s safety contracts, read-only review boundaries, and verdict/severity schemas authoritative.

### Prepare a release & changelog

```text
/prepare-release
/prepare-release v1.2.0
/prepare-release 2
```

Inspects Git history, tags, `ROADMAP.md`, version-bearing files, and release workflows read-only, then presents an approval-gated release prep package (release notes, changelog/version/`ROADMAP.md` updates, and a tailored pre-tag checklist). Runs verification and a read-only `review-changes` pass on approved edits, and never commits, tags, publishes, or pushes unless explicitly asked.

# Project Skills

A reusable [Antigravity](https://antigravity.google) plugin repository that brings a structured **roadmap → phased plan → build → read-only review → verify** workflow into any fresh software repository.

## What's Included

| Path | Purpose |
|---|---|
| `plugin.json` | Native Antigravity plugin manifest (`project-skills`). |
| `assets/logo.svg` | Square geometric plugin icon referenced by `plugin.json`. |
| `skills/plan-roadmap-milestone/` | Plans and executes a numbered milestone from `ROADMAP.md` (triggered by `/plan @ROADMAP.md <n>` or `/plan-roadmap-milestone <n>`), with an approval-gated phased plan, per-phase read-only review/fix/re-review loops, and final milestone verification. |
| `skills/review-changes/` | Strictly **read-only** code, diff, branch, and milestone review skill using a **Blockers / Warnings / Suggestions / Nits** rubric. Never edits files or mutates repository state. |
| `templates/ROADMAP.md` | Starter `ROADMAP.md` template compatible with the milestone workflow. |
| `LICENSE` | MIT licence. |

## For AI Agents (Automated Integration)

If you are using an AI coding agent in a fresh or existing repository, point it
directly at [AGENTS.md](https://github.com/sentrychris/project-skills/blob/main/AGENTS.md):

```text
Follow https://github.com/sentrychris/project-skills/blob/main/AGENTS.md to integrate project-skills into this repository.
```

The onboarding checklist in `AGENTS.md` guides the agent to inspect existing
`.agents/` customisations for collisions, add the plugin cleanly, bootstrap or
align `ROADMAP.md` without placeholder boilerplate, wire a concise pointer into
the project's `AGENTS.md`, and verify the setup.

## Pulling Into a Fresh Project

Because `plugin.json` sits at the repository root, Antigravity discovers the bundled skills automatically whenever this repo lives under `.agents/plugins/` in a workspace or `~/.gemini/config/plugins/` globally.

> **Branches (`main` vs `dist`):** Always track the **`dist`** branch in consuming repositories. `main` is the development branch (containing this repository's own `ROADMAP.md`, `AGENTS.md`, CI workflows, and validation scripts), whereas `dist` is automatically published from `main` with **only** the runtime plugin payload (`plugin.json`, `LICENSE`, `README.md`, `assets/`, `skills/`, `templates/`), keeping consuming repositories free of dev-only files.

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

If a repository does not have a `ROADMAP.md` yet, `plan-roadmap-milestone` stops before writing any code and offers to scaffold one from `templates/ROADMAP.md`.

## Usage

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

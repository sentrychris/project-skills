# Project Skills

A reusable [Antigravity](https://antigravity.google) plugin that adds a structured delivery workflow to any software repository: initialise a roadmap, plan and build milestones in phases, run read-only reviews, polish human-facing docs, and prepare releases.

## What's Included

| Path | Purpose |
|---|---|
| `plugin.json` | Native Antigravity plugin manifest (`project-skills`). |
| `assets/logo.svg` | Square geometric plugin icon referenced by `plugin.json`. |
| `skills/init-roadmap/` | Create a new `ROADMAP.md` from real repository context, or audit an existing roadmap without rewriting its scope (`/init-roadmap`). |
| `skills/plan-roadmap-milestone/` | Plan and build a numbered milestone from `ROADMAP.md` in phases, with approval gates and read-only reviews after every phase (`/plan @ROADMAP.md <n>`). |
| `skills/review-changes/` | Run a strictly **read-only** code, diff, branch, or milestone review grouped by **Blockers**, **Warnings**, **Suggestions**, and **Nits** (`/review-changes`). |
| `skills/content-formatting/` | Write, rewrite, or audit human-facing docs, READMEs, release notes, and product copy so readers can scan them effortlessly (`/content-formatting`). |
| `skills/prepare-release/` | Turn completed milestones and Git history into draft release notes, changelog entries, version checklists, and `ROADMAP.md` updates without committing or pushing unasked (`/prepare-release`). |
| `skills/configure-project-skills/` | Inspect your repository read-only and configure optional per-workflow overlays under `.agents/project-skills/` behind an approval gate (`/configure-project-skills`). |
| `templates/ROADMAP.md` | Starter `ROADMAP.md` template compatible with the milestone workflow. |
| `templates/project-skills/` | Starter overlay templates (`config.md`, `review.md`, `plan.md`, `release.md`) for project-specific rules and companion skills. |
| `LICENSE` | MIT licence. |

## For AI Agents (Automated Integration)

Point an AI coding agent directly at [AGENTS.md](https://github.com/sentrychris/project-skills/blob/main/AGENTS.md) inside any fresh or existing repository:

```text
Follow https://github.com/sentrychris/project-skills/blob/main/AGENTS.md to integrate project-skills into this repository.
```

That onboarding checklist guides your agent step by step:

- Inspect existing `.agents/` customisations and classify local skills.
- Add `project-skills` cleanly from the `dist` branch.
- Create or align `ROADMAP.md` without leaving placeholder boilerplate.
- Optionally configure `.agents/project-skills/` overlays with `/configure-project-skills`, add a short pointer to `AGENTS.md`, and verify the setup.

## Pulling Into a Fresh Project

Because `plugin.json` sits at the repository root, Antigravity discovers the bundled skills automatically whenever this repo lives under `.agents/plugins/` in a workspace or `~/.gemini/config/plugins/` globally.

> **Branches (`main` vs `dist`):** Always track the **`dist`** branch in consuming repositories. `main` holds development files (`ROADMAP.md`, `AGENTS.md`, `CHANGELOG.md`, CI workflows, and scripts), while `dist` is published automatically with only the runtime plugin files (`plugin.json`, `LICENSE`, `README.md`, `assets/`, `skills/`, `templates/`).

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

The milestone workflow expects a `ROADMAP.md` (or `roadmap.md`) with numbered milestone headings (`## 1. ...`, `## 2. ...`) and checkbox items (`[ ]`, `[~]`, `[x]`).

Copy the starter template into a new repository:

```sh
# From a project using Option 1 or Option 2
cp .agents/plugins/project-skills/templates/ROADMAP.md ./ROADMAP.md
```

You can also run `/init-roadmap` to draft a roadmap interactively or check an existing one against the contract. If `ROADMAP.md` is missing or malformed when you start a milestone, `plan-roadmap-milestone` pauses and offers to run `init-roadmap` first. Projects that store their roadmap in a subdirectory (such as `docs/ROADMAP.md`) can record that path once in `.agents/project-skills/config.md` via `/configure-project-skills`.

## Usage

### Initialise or audit a roadmap

```text
/init-roadmap
/init-roadmap @docs/ROADMAP.md
```

- **No roadmap yet:** Inspects your repository and drafts `ROADMAP.md` from real project metadata and folders, waiting for your confirmation before writing.
- **Existing roadmap:** Runs a strictly **read-only** contract audit (`PASS` or `NEEDS ALIGNMENT`) and asks before making minimal structural fixes without changing your scope.

### Plan and build a milestone

```text
/plan @ROADMAP.md 1
```

(Also accepts `/plan @roadmap.md <n>` or `/plan-roadmap-milestone <n>`.)

The agent will:

1. Read Milestone `<n>` together with your repository's `AGENTS.md`, docs, local skills, overlays, and CI checks.
2. Present a phased implementation plan and wait for your approval before editing files.
3. Build one phase at a time, running a **read-only review** (`review-changes`, preferably in a read-only `research` subagent), fixing findings, and re-reviewing until clean.
4. Run a final holistic read-only review across the whole milestone and execute your verification suite.

### Run a standalone read-only review

```text
/review-changes
/review-changes main..HEAD
/review-changes PR #42
```

The reviewer inspects your diff, surrounding code, tests, and docs without modifying any files. It returns a clear verdict (`APPROVE` or `CHANGES REQUESTED`) and groups findings into **Blockers**, **Warnings**, **Suggestions**, and **Nits**.

### Write or polish human-facing docs

```text
/content-formatting
```

- Rewrites or audits `README.md`, release notes, user guides, and product copy to remove walls of text, stacked noun phrases, and leaked internal symbol names.
- Leaves agent-facing contracts (`SKILL.md`, `AGENTS.md`, reference rubrics) and formal specifications untouched unless you explicitly ask to edit them.
- Works standalone or as a companion skill wired into `.agents/project-skills/review.md` (read-only clarity check) and `release.md` (user-facing release-notes polish).

### Configure project-specific overlays & companion skills

```text
/configure-project-skills
```

- Inspects your repository read-only and proposes optional overlays under `.agents/project-skills/` (`config.md`, `review.md`, `plan.md`, `release.md`), waiting for your approval before writing files.
- Sorts existing local skills into overlapping workflows (recommending **Extract & Retire**, with **Bridge** for multi-agent repos), companion hooks (kept standalone and triggered by path or stage), and unrelated skills (left untouched).
- Core workflows load these overlays automatically and pass relevant review overlays and companion skills into read-only review subagents while keeping every safety boundary intact.

### Prepare a release & changelog

```text
/prepare-release
/prepare-release v1.3.0
/prepare-release 2
```

The skill inspects Git history, tags, `ROADMAP.md`, version files, and release workflows read-only. It then presents draft release notes, proposed file edits, and a pre-tag checklist for approval. After applying approved edits, it runs verification and a read-only `review-changes` pass — and never commits, tags, publishes, or pushes unless you explicitly ask.

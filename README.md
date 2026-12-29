# Project Skills

A reusable set of Agent Skills and native plugins that adds a structured delivery workflow to any repository. Use it with [Antigravity](https://antigravity.google), Claude Code, Gemini CLI, Cursor, OpenAI Codex, GitHub Copilot, and any other client that supports the open [Agent Skills](https://agentskills.io) format.

## What's Included

| Path | Purpose |
|---|---|
| `plugin.json` | Native Antigravity plugin manifest (`project-skills`). |
| `.claude-plugin/` | Native Claude Code plugin manifest (`plugin.json`) and marketplace catalogue (`marketplace.json`). |
| `gemini-extension.json` | Native Gemini CLI extension manifest. |
| `.cursor-plugin/plugin.json` | Native Cursor plugin manifest. |
| `assets/logo.svg` | Square geometric plugin icon shared by Antigravity and Cursor manifests. |
| `skills/init-roadmap/` | Create a new `ROADMAP.md` from your repo context, or audit an existing roadmap without rewriting its scope (`/init-roadmap`). Bundles its starter template in `assets/`. |
| `skills/plan-roadmap-milestone/` | Plan and build a numbered milestone from `ROADMAP.md` in phases, with approval gates and read-only reviews after every phase (`/plan-roadmap-milestone <n>` or `/plan @ROADMAP.md <n>`). |
| `skills/review-changes/` | Run a strictly **read-only** code, diff, branch, or milestone review grouped by **Blockers**, **Warnings**, **Suggestions**, and **Nits** (`/review-changes`). |
| `skills/content-formatting/` | Write, rewrite, or audit human-facing docs, READMEs, release notes, and product copy so readers can scan them effortlessly (`/content-formatting`). |
| `skills/prepare-release/` | Turn completed milestones and Git history into draft release notes, changelog entries, version checklists, and `ROADMAP.md` updates without committing or pushing unasked (`/prepare-release`). |
| `skills/configure-project-skills/` | Inspect your repository read-only and configure optional overlays under `.agents/project-skills/` behind an approval gate (`/configure-project-skills`). Bundles its starter templates in `assets/`. |
| `skills/ship-milestones/` | Deliver a sequence of numbered milestones end to end only when explicitly invoked, behind an upfront pre-flight check with reviews, release prep, pushes, and CI fixes (`/ship-milestones 25-28`). |
| `templates/ROADMAP.md` | Root copy of the starter `ROADMAP.md` template for manual setup. |
| `templates/project-skills/` | Root copies of the four starter overlay templates (`config.md`, `review.md`, `plan.md`, `release.md`). |
| `LICENSE` | MIT licence. |

## For AI Agents (Automated Integration)

Point any AI coding agent at [AGENTS.md](https://github.com/sentrychris/project-skills/blob/main/AGENTS.md) inside a fresh or existing repository:

```text
Follow https://github.com/sentrychris/project-skills/blob/main/AGENTS.md to integrate project-skills into this repository.
```

That guide walks your agent through setup step by step:

- Inspect existing local skills and repo docs across providers.
- Install `project-skills` using the right method for your coding agent.
- Create or align `ROADMAP.md` without leaving placeholder boilerplate.
- Optionally configure `.agents/project-skills/` overlays with `/configure-project-skills`, add a short workflow pointer to `AGENTS.md`, and verify the setup.

## Installation

> **Branches (`main` vs `dist`):** Use the **`dist`** branch for Git-based plugin installs. `main` holds development files (`ROADMAP.md`, `AGENTS.md`, `CHANGELOG.md`, CI workflows, and scripts), while `dist` publishes only the runtime plugin manifests, skills, assets, and templates. Direct CLI installs from `main` also work because the manifests and `skills/` live at the root on both branches.

### Claude Code

Install directly from this repository in one step (Claude Code 2.1.275 or later):

```text
/plugin install project-skills --marketplace sentrychris/project-skills
```

Or add the marketplace and install in two steps:

```text
/plugin marketplace add sentrychris/project-skills
/plugin install project-skills@project-skills
```

Claude Code automatically discovers all seven skills under the `project-skills` namespace (for example `/project-skills:plan-roadmap-milestone 1` or `/project-skills:review-changes`).

### Gemini CLI

Install as a Gemini CLI extension from the clean `dist` branch:

```sh
gemini extensions install https://github.com/sentrychris/project-skills --ref dist
```

Gemini CLI loads all seven bundled skills automatically when the extension is enabled.

### Cursor, Codex, GitHub Copilot & Other Agent Skills Clients

Install the seven skills into `.agents/skills/` (or your client's skill directory) with the open Agent Skills CLI:

```sh
npx skills add sentrychris/project-skills
```

Each skill keeps its starter templates inside `skills/*/assets/`, so standalone installs work cleanly even when root `templates/` is not copied. For Cursor plugin setups, `.cursor-plugin/plugin.json` is also included at the repository root.

### Antigravity

Antigravity discovers `plugin.json` automatically whenever this repository sits under `.agents/plugins/` in a workspace or `~/.gemini/config/plugins/` globally.

#### Option 1: Per-project Git submodule (recommended for shared repos)

```sh
# HTTPS (recommended for public/team repos and keyless clones)
git submodule add -b dist https://github.com/sentrychris/project-skills.git .agents/plugins/project-skills

# Or SSH (for personal SSH-authenticated setups)
git submodule add -b dist git@github.com:sentrychris/project-skills.git .agents/plugins/project-skills
```

Pull updates later (tracks the `dist` branch recorded in `.gitmodules`):

```sh
git submodule update --remote .agents/plugins/project-skills
```

Clone a repository that uses this submodule:

```sh
git clone --recurse-submodules <your-project-repo>
```

#### Option 2: Per-project Git subtree (no submodule step on clone)

```sh
git subtree add --prefix .agents/plugins/project-skills https://github.com/sentrychris/project-skills.git dist --squash
```

Pull updates later:

```sh
git subtree pull --prefix .agents/plugins/project-skills https://github.com/sentrychris/project-skills.git dist --squash
```

#### Option 3: Machine-global plugin (available in every project)

```sh
# macOS / Linux
git clone --branch dist https://github.com/sentrychris/project-skills.git ~/.gemini/config/plugins/project-skills

# Windows (PowerShell)
git clone --branch dist https://github.com/sentrychris/project-skills.git "$env:USERPROFILE\.gemini\config\plugins\project-skills"
```

## Requirement: `ROADMAP.md`

The milestone workflow expects a `ROADMAP.md` (or `roadmap.md`) with numbered milestone headings (`## 1. ...`, `## 2. ...`) and checkbox items (`[ ]`, `[~]`, `[x]`).

Run `/init-roadmap` to draft one from your repository context or audit an existing file. If you installed this repository under `.agents/plugins/project-skills/` (Antigravity Option 1 or 2), you can also copy the starter template directly:

```sh
cp .agents/plugins/project-skills/templates/ROADMAP.md ./ROADMAP.md
```

If `ROADMAP.md` is missing or malformed when you start a milestone, `plan-roadmap-milestone` pauses and offers to run `init-roadmap` first. Projects that keep their roadmap in a subdirectory (such as `docs/ROADMAP.md`) can record that path once in `.agents/project-skills/config.md` via `/configure-project-skills`.

## Usage

Command prefixes vary slightly by client. Use `/skill-name` in most tools, `/project-skills:skill-name` in Claude Code plugins, or ask in plain language.

### Initialise or audit a roadmap

```text
/init-roadmap
/init-roadmap @docs/ROADMAP.md
```

- **No roadmap yet:** Inspects your repository and drafts `ROADMAP.md` from real project metadata and folders, waiting for your confirmation before writing.
- **Existing roadmap:** Runs a strictly **read-only** contract audit (`PASS` or `NEEDS ALIGNMENT`) and asks before making minimal structural fixes without changing your scope.

### Plan and build a milestone

```text
/plan-roadmap-milestone 1
/plan @ROADMAP.md 1
```

Use `/plan-roadmap-milestone 1` (or `/project-skills:plan-roadmap-milestone 1` in Claude Code) when your client reserves `/plan` for a built-in command.

The agent will:

1. Read Milestone `<n>` together with your repository's `AGENTS.md`, docs, local skills, overlays, and CI checks.
2. Present a phased implementation plan and wait for your approval before editing files.
3. Build one phase at a time, running a **read-only review** (`review-changes`), fixing findings, and re-reviewing until clean. Reviews run in a fresh read-only subagent when supported, or directly in context otherwise.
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
- Works cleanly across multi-provider repos, discovering local skills in `.agents/skills/`, `.claude/skills/`, `.cursor/skills/`, `.codex/skills/`, `.gemini/skills/`, and `.github/skills/`.
- Sorts repo-authored local skills into overlapping workflows (recommending **Extract & Retire**, with **Bridge** for multi-agent repos), companion hooks (kept standalone and triggered by path or stage), and unrelated skills (left untouched).
- Core workflows load these overlays automatically and pass relevant review overlays and companion skills into read-only review subagents while keeping every safety boundary intact.

### Prepare a release & changelog

```text
/prepare-release
/prepare-release v1.4.0
/prepare-release 2
```

The skill inspects Git history, tags, `ROADMAP.md`, version files, and release workflows read-only. It then presents draft release notes, proposed file edits, and a pre-tag checklist for approval. After applying approved edits, it runs verification and a read-only `review-changes` pass — and never commits, tags, publishes, or pushes unless you explicitly ask.

### Ship multiple milestones in sequence

```text
/ship-milestones 25-28
/ship-milestones 25, 26, 28
```

This skill runs only when you explicitly invoke it and never triggers automatically. Standalone `/plan-roadmap-milestone` and `/prepare-release` keep their normal approval gates.

The agent will:

1. Run a read-only pre-flight check across your roadmap, working tree, target branch, release baseline, and CI tooling.
2. Present one upfront Flight Plan for confirmation before editing any files, and warn before touching a default or release branch.
3. Plan, build, review, and prepare release metadata for each milestone in order, keeping every read-only review loop intact.
4. Commit and push each milestone to your confirmed branch without creating tags unless you explicitly enable tagging (and then only after CI passes).
5. Watch CI after each push, fix failures within a retry cap, and stop cleanly with a resumable checkpoint if it hits a blocker.
6. Return a summary of every delivered milestone alongside a Decision Log listing every default choice made along the way.

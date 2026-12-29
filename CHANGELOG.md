# Changelog

All notable changes to **project-skills** are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and
this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
This file is tracked on the `main` development branch and excluded from the
clean `dist` consumer branch.

## [v1.5.0] — 2026-12-29

### Added
- **`ship-milestones` skill (`/ship-milestones`):** Added a seventh bundled
  skill (`skills/ship-milestones/`) that delivers a sequence or range of
  `ROADMAP.md` milestones in order when you explicitly invoke it.
  - Starts with one read-only pre-flight check and upfront confirmation gate,
    warning before touching a default or release branch.
  - Composes `plan-roadmap-milestone`, `review-changes`, and `prepare-release`
    without weakening their standalone approval gates or skipping read-only
    reviews.
  - Tracks commit and version baselines across untagged milestones, watches CI
    across providers with bounded fixes, creates tags only after CI passes when
    explicitly enabled, and reports a Decision Log or resumable checkpoint.
- **Interactive onboarding site (`site/`):** Added a static GitHub Pages guide
  and deployment workflow (`.github/workflows/deploy-pages.yml`) on `main`
  (excluded from `dist`). It walks readers through all seven core skills,
  project overlays, and local skills with a simulated agent session.

### Changed
- **Optional overlay fields for batch delivery & CI watching:** Extended
  `templates/project-skills/config.md` (and its synced skill-asset copy) plus
  the overlay contract with optional integration-branch and read-only CI watch
  fields. Overlays stay declarative and can never enable unattended runs, skip
  pre-flight checks, or push and tag on their own.
- **Cross-manifest parity, docs & validation:** Updated `README.md`,
  `AGENTS.md`, `review-changes`, and all five provider manifests (`description`,
  plus `keywords` on Claude Code and Cursor) for all seven bundled skills. Automated checks now also
  verify `keywords` and `license` parity across Claude Code and Cursor
  manifests and confirm `skills/ship-milestones/` ships cleanly on `dist`.

## [v1.4.0] — 2026-12-27

### Added
- **Multi-provider plugin & extension manifests:** Added native manifests for
  Claude Code (`.claude-plugin/plugin.json` and `.claude-plugin/marketplace.json`),
  Gemini CLI (`gemini-extension.json`), and Cursor (`.cursor-plugin/plugin.json`)
  alongside Antigravity's root `plugin.json`. All manifests ship on `dist` and
  stay validated in strict metadata and version parity.
- **Self-contained skill templates:** Bundled starter templates inside
  `skills/init-roadmap/assets/ROADMAP.md` and
  `skills/configure-project-skills/assets/project-skills/` so standalone
  installs via `npx skills add`, `.agents/skills/`, or `.claude/skills/` work
  without broken root links. Root `templates/` copies remain in place and stay
  synced via automated validation.

### Changed
- **Provider-agnostic skill contracts & multi-client discovery:** Generalised
  plan approval, slash-command wording, and delegating read-only reviews to a
  subagent (with in-context fallback) across the five updated workflow skills
  (`init-roadmap`, `plan-roadmap-milestone`, `review-changes`,
  `prepare-release`, and `configure-project-skills`). Expanded local skill
  discovery across `.agents/skills/`, `.claude/skills/`, `.cursor/skills/`,
  `.codex/skills/`, `.gemini/skills/`, and `.github/skills/` while ignoring
  installed copies of `project-skills`'s own bundled skills.
- **Multi-provider docs, overlays & validation:** Updated `README.md` and
  `AGENTS.md` with setup and usage steps for Antigravity, Claude Code, Gemini
  CLI, Cursor, OpenAI Codex, GitHub Copilot, and `npx skills`. Aligned
  `ROADMAP.md`, local `.agents/project-skills/` overlays, validation, and tests
  to keep `skills/` links self-contained and verify all provider manifests on
  `main` and `dist`.

## [v1.3.0] — 2026-12-26

### Added
- **`content-formatting` skill (`/content-formatting`):** Added a sixth bundled
  skill (`skills/content-formatting/`) for writing, rewriting, and auditing
  human-facing docs, READMEs, release notes, and product copy. It applies
  psycholinguistic clarity principles to cut walls of text and internal jargon
  while leaving agent contracts and formal specs untouched.
- **Local workflow overlays (`.agents/project-skills/`):** Added `config.md`,
  `review.md`, `plan.md`, and `release.md` on `main` (excluded from `dist`) so
  this repository uses its own overlay contract and runs `content-formatting`
  on human-facing docs and release notes.

### Changed
- **Portable companion-skill wiring in overlays:** Updated the overlay contract,
  core skills, and starter templates (`templates/project-skills/`) so projects
  can reference plugin-bundled skills like `content-formatting` by name across
  submodule, subtree, and global installs. Also added `content-formatting` to
  checks for colliding local skills and to guidance for drafting release notes.
- **Human-readable docs & onboarding refresh:** Applied `/content-formatting`
  to `README.md`, `CHANGELOG.md`, and `plugin.json` (`description`) for faster
  scanning. Updated `AGENTS.md` and `dist` tests to cover all six bundled
  skills and confirm `.agents/project-skills/` stays excluded from `dist`.

## [v1.2.0] — 2026-12-25

### Added
- **`configure-project-skills` skill (`/configure-project-skills`):** Inspects
  your repository read-only and configures optional per-workflow overlays under
  `.agents/project-skills/` behind an approval gate. Classifies local skills
  into overlapping workflows (**Extract & Retire** by default, or **Bridge**
  for multi-agent repos), standalone companion hooks, and unrelated skills
  (`skills/configure-project-skills/`).
- **Per-workflow overlay contract & starter templates:** Added the overlay
  specification (`skills/configure-project-skills/references/overlay-contract.md`)
  and four starter templates shipped on `dist` under `templates/project-skills/`
  (`config.md`, `review.md`, `plan.md`, `release.md`). Defines lazy loading,
  roadmap-path resolution, portable path safety, and safety-contract precedence.
- **Overlay template validation & tests:** Validation checks now verify
  `templates/project-skills/` for exact casing, leading headings, broken or
  escaping symlinks, and stray files across both `main` and `--dist` modes,
  backed by unit and live `dist` tests.

### Changed
- **Overlay discovery & subagent handoff:** Updated `init-roadmap`,
  `plan-roadmap-milestone`, `review-changes`, and `prepare-release` to resolve
  custom roadmap paths from `.agents/project-skills/config.md` and load
  workflow overlays, with safe fallback to local skills. Spawned read-only
  review subagents now also receive matching review overlays and triggered
  companion skills.
- **Onboarding docs & manifest refresh:** Updated `AGENTS.md` (with overlay
  classification and `/configure-project-skills`), `README.md`, and
  `plugin.json` to cover all five bundled skills and `templates/project-skills/`.

## [v1.1.0] — 2026-12-25

### Added
- **`init-roadmap` skill (`/init-roadmap`):** Drafts a new `ROADMAP.md` from
  real repository metadata and folders without placeholder text, or runs a
  read-only contract audit (`PASS` / `NEEDS ALIGNMENT`) and asks before making
  minimal structural fixes (`skills/init-roadmap/`).
- **`prepare-release` skill (`/prepare-release`):** Inspects Git history, tags,
  release workflows, and owned version files read-only to draft grounded release
  notes, changelog and `ROADMAP.md` updates, and a pre-tag checklist. Runs
  verification and a read-only diff review on approved edits, and never commits,
  tags, publishes, or pushes unasked (`skills/prepare-release/`).
- **Automated CI validation & clean `dist` publishing:** Added zero-dependency
  Node.js validation and `dist`-assembly scripts with test coverage plus GitHub
  Actions workflows (`.github/workflows/validate.yml` and `publish-dist.yml`)
  that publish only the runtime consumer payload to `dist`.
- **Plugin polish & licensing:** Added the MIT licence (`LICENSE`), a square
  SVG plugin icon (`assets/logo.svg`), and workspace dogfooding configuration
  (`.agents/skills.json` and `ROADMAP.md` on `main`).

### Changed
- **Consumer install target switched to `dist`:** Updated `README.md` and
  `AGENTS.md` submodule, subtree, and global-clone commands to track `dist`,
  keeping consuming repositories free of `project-skills`'s own dev files.
- **Cross-skill integration & manifest refresh:** Wired `plan-roadmap-milestone`
  to delegate missing or non-conforming roadmaps to `init-roadmap`, added
  `ROADMAP.md`/`roadmap.md` disambiguation across roadmap skills, extended
  `review-changes` to cover release-prep diffs, and refreshed `plugin.json`.

## [v1.0.0] — 2026-12-25

### Added
- Initial project-agnostic Antigravity plugin (`plugin.json`) bundling
  `plan-roadmap-milestone` and strictly read-only `review-changes` skills with
  progressive-disclosure references (`roadmap-contract.md`, `review-rubric.md`).
- Starter `templates/ROADMAP.md` template, human setup guide (`README.md`), and
  agent onboarding/maintenance guide (`AGENTS.md`).

[v1.5.0]: https://github.com/sentrychris/project-skills/compare/v1.4.0...v1.5.0
[v1.4.0]: https://github.com/sentrychris/project-skills/compare/v1.3.0...v1.4.0
[v1.3.0]: https://github.com/sentrychris/project-skills/compare/v1.2.0...v1.3.0
[v1.2.0]: https://github.com/sentrychris/project-skills/compare/v1.1.0...v1.2.0
[v1.1.0]: https://github.com/sentrychris/project-skills/compare/c375d4c...v1.1.0
[v1.0.0]: https://github.com/sentrychris/project-skills/commit/c375d4c

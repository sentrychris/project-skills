# Changelog

All notable changes to **project-skills** are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and
this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
This file is tracked on the `main` development branch and excluded from the
clean `dist` consumer branch.

## [v1.2.0] — 2026-12-25

### Added
- **`configure-project-skills` skill (`/configure-project-skills`):** Inspects a
  repository's docs, CI checks, roadmap path, and existing local skills
  read-only, then scaffolds, audits, or migrates optional per-workflow overlays
  under `.agents/project-skills/` behind an explicit approval gate. Classifies
  local skills into overlapping workflow skills (recommending **Extract &
  Retire** by default, with **Bridge** and exact name-collision guidance for
  multi-agent repositories), standalone companion hook skills, and unrelated
  standalone skills (`skills/configure-project-skills/`).
- **Per-workflow overlay contract & starter templates:** Added the canonical
  overlay specification (`skills/configure-project-skills/references/overlay-contract.md`)
  and four project-agnostic starter templates shipped on `dist` under
  `templates/project-skills/` (`config.md`, `review.md`, `plan.md`,
  `release.md`), defining lazy-loading boundaries, roadmap-path precedence,
  portable repo-contained path safety, and safety-contract precedence.
- **Overlay template validation & test coverage:** Added
  `validateOverlayTemplates()` in `scripts/validate.mjs` (enforcing exact
  casing, regular files, leading level-1 headings, escaping/dangling symlink
  checks, and stray/junk entry rejection in both `main` and `--dist` modes)
  along with unit and live `dist` tests in `scripts/validate.test.mjs` and
  `scripts/build-dist.test.mjs`.

### Changed
- **Two-tier overlay discovery & subagent propagation across core skills:**
  Updated `init-roadmap`, `plan-roadmap-milestone`, `review-changes`, and
  `prepare-release` (and their reference guides) to resolve custom roadmap paths
  from `.agents/project-skills/config.md`, load per-workflow overlays (Tier 1)
  or fall back to extracting domain invariants from local skills (Tier 2) while
  preserving core safety contracts, record unrun commands and invalid/missing
  references under **Verification Gaps** during read-only reviews, and
  explicitly propagate `config.md`, `review.md`, and triggered companion audit
  skills (with diff-expansion refresh on re-reviews) into spawned read-only
  `research` subagents.
- **Onboarding docs & manifest refresh:** Updated `AGENTS.md` (replacing the
  binary keep-or-replace overlap prompt with overlay classification and
  `/configure-project-skills`), `README.md`, and `plugin.json` description to
  cover all five bundled skills and `templates/project-skills/`.

## [v1.1.0] — 2026-12-25

### Added
- **`init-roadmap` skill (`/init-roadmap`):** Scaffolds a new `ROADMAP.md` from
  `templates/ROADMAP.md` using real repository metadata and directory layers
  (never writing unfilled placeholders), or runs a strictly read-only contract
  audit (`PASS` / `NEEDS ALIGNMENT`) and approval-gated structural alignment
  without silently rewriting project scope (`skills/init-roadmap/`).
- **`prepare-release` skill (`/prepare-release`):** Discovers Git history, tags,
  release docs/workflows, local skills, and owned version-bearing files
  read-only; drafts grounded release notes, changelog/version/`ROADMAP.md`
  updates, and a tailored pre-tag checklist; runs verification and a read-only
  `review-changes` pass on approved edits; and never commits, tags, publishes,
  or pushes unless explicitly asked (`skills/prepare-release/`).
- **Automated CI validation & clean `dist` distribution:** Added zero-dependency
  Node.js validation and `dist`-assembly scripts with `node:test` coverage
  (`scripts/validate.mjs`, `scripts/build-dist.mjs`) plus
  `.github/workflows/validate.yml` and `.github/workflows/publish-dist.yml`,
  publishing only the runtime consumer allowlist (`plugin.json`, `LICENSE`,
  `README.md`, `assets/`, `skills/`, `templates/`) to `dist` via incremental
  fast-forward commits.
- **Plugin polish & licensing:** Added the MIT licence (`LICENSE`), a `128×128`
  Versyx greyscale SVG icon (`assets/logo.svg`) wired into `plugin.json`, and
  workspace dogfooding configuration (`.agents/skills.json` and `ROADMAP.md` on
  `main`).

### Changed
- **Consumer install target switched to `dist`:** Updated `README.md` and
  `AGENTS.md` submodule, subtree, and global-clone commands to track the clean
  `dist` branch, keeping consuming repositories free of `project-skills`'s own
  `ROADMAP.md`, `AGENTS.md`, `CHANGELOG.md`, CI workflows, and scripts.
- **Cross-skill integration & manifest refresh:** Updated
  `plan-roadmap-milestone` and `roadmap-contract.md` to delegate missing or
  non-conforming roadmaps to `init-roadmap`, added `ROADMAP.md`/`roadmap.md`
  dual-file disambiguation across all roadmap-reading skills, updated
  `review-changes` to cover `prepare-release` diff reviews, and refreshed
  `plugin.json` description and `suggestedPrompts`.

## [v1.0.0] — 2026-12-25

### Added
- Initial project-agnostic Antigravity plugin (`plugin.json`) bundling
  `plan-roadmap-milestone` and strictly read-only `review-changes` skills with
  progressive-disclosure references (`roadmap-contract.md`, `review-rubric.md`).
- Starter `templates/ROADMAP.md` template, human setup guide (`README.md`), and
  agent onboarding/maintenance guide (`AGENTS.md`).

[v1.2.0]: https://github.com/sentrychris/project-skills/compare/v1.1.0...v1.2.0
[v1.1.0]: https://github.com/sentrychris/project-skills/compare/c375d4c...v1.1.0
[v1.0.0]: https://github.com/sentrychris/project-skills/commit/c375d4c

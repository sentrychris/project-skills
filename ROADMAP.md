# Project Roadmap

This document tracks prioritised milestones and deliverables for **project-skills** (current release: **v1.5.0**).

> **For contributors & AI coding agents:** Consult this roadmap before planning or scoping feature work, work through numbered milestones in order unless redirected, and keep item statuses, checkboxes, and release versions up to date as work moves from planning to shipped releases. This file lives on the `main` development branch only and is excluded from the clean `dist` consumer branch.

## Status Legend

- `[ ]` **Planned** — Accepted into the roadmap; not yet started.
- `[~]` **In Progress** — Actively being designed, implemented, or verified on a working branch.
- `[x]` **Shipped** — Merged to the default branch and released (annotated with `vX.Y.Z`).

## Architecture Layers

- **`manifest`** — Multi-provider plugin and extension manifests, metadata, and visual assets (`plugin.json`, `.claude-plugin/`, `.cursor-plugin/`, `gemini-extension.json`, `assets/`).
- **`skills`** — Reusable multi-provider Agent Skills, bundled template assets, and reference rubrics (`skills/`).
- **`templates`** — Root starter templates kept in sync with bundled skill assets (`templates/`).
- **`docs`** — Human and agent documentation (`README.md`, `AGENTS.md`, `ROADMAP.md`, `CHANGELOG.md`).
- **`ci`** — Automated validation and clean `dist` branch publishing (`.github/workflows/`, `scripts/`).

---

## 1. CI Validation & Clean `dist` Distribution *(Shipped — v1.1.0)*

- `[x]` **Automated Plugin & Link Validation (`validate.yml`)**
  - **Target layers:** `ci`, `manifest`, `skills`, `docs`
  - **Scope:** Add a zero-dependency validation script runnable both locally and in `.github/workflows/validate.yml` on every push and pull request. Verify `plugin.json` parses cleanly and contains only supported Antigravity top-level manifest fields, `logo` points to an existing relative asset, every `skills/<dir>/SKILL.md` has valid YAML frontmatter whose `name` matches `<dir>` with a non-empty `description`, every relative Markdown link across the repository resolves to an existing file, and `ROADMAP.md` / `templates/ROADMAP.md` follow `roadmap-contract.md`.
- `[x]` **Clean `dist` Branch Publishing (`publish-dist.yml`)**
  - **Target layers:** `ci`, `manifest`, `skills`, `templates`, `docs`
  - **Scope:** Add a GitHub Actions workflow triggered on pushes to `main` (and `workflow_dispatch`) that builds and publishes a stripped consumer distribution tree on the `dist` branch containing only runtime plugin files (`plugin.json`, `LICENSE`, `README.md`, `assets/`, `skills/`, `templates/`), excluding development-only files (`ROADMAP.md`, `AGENTS.md`, `.github/`, `.agents/`, `.gitignore`, `scripts/`). Validate the assembled `dist` tree before pushing so every link and manifest reference inside `dist` (including `README.md` links to `AGENTS.md` on `main`) resolves cleanly with zero broken relative links.
- `[x]` **Switch Consumer Integration Docs to `dist`**
  - **Target layers:** `docs`
  - **Scope:** Once the `dist` branch is live and verified on `origin`, update `README.md` and `AGENTS.md` install commands to target `dist` (`-b dist` for submodule/global clone, `dist` for subtree), document the `main` (development) vs `dist` (clean consumer payload) split, and add the local validation command under **Checks** in `AGENTS.md`.

---

## 2. Reusable Workflow Skill Expansion *(Shipped — v1.1.0)*

- `[x]` **Roadmap Initialisation & Contract Audit Skill**
  - **Target layers:** `skills`, `templates`, `manifest`, `docs`
  - **Scope:** Evaluate and add a strictly project-agnostic skill (e.g. `init-roadmap`) for scaffolding a new `ROADMAP.md` from `templates/ROADMAP.md` or auditing an existing roadmap against `roadmap-contract.md` without silently rewriting project scope.
- `[x]` **Release & Changelog Preparation Skill**
  - **Target layers:** `skills`, `manifest`, `docs`
  - **Scope:** Add a strictly project-agnostic skill for turning completed roadmap milestones and commit history into structured release notes, version/tagging checklists, and `ROADMAP.md` `[~]` → `[x]` updates while respecting each consuming repository's own release process.

---

## 3. Project-Specific Overlays & Companion Skill Composition *(Shipped — v1.2.0)*

- `[x]` **Per-Workflow Overlay Contract & Starter Templates**
  - **Target layers:** `templates`, `skills`, `docs`
  - **Scope:** Define a strictly project-agnostic convention for optional, lazy-loaded per-workflow project overlays under `.agents/project-skills/` (`config.md`, `review.md`, `plan.md`, `release.md`) plus starter templates under `templates/project-skills/` (shipped on `dist`). Document clear contract-precedence rules so `project-skills` always owns safety boundaries (read-only review sandbox, approval gates, no unasked commit/tag/push), verdict/severity schemas, and loop mechanics, while project overlays inject domain lenses, custom roadmap paths, verification hooks, and conditional companion skills.
- `[x]` **Two-Tier Overlay Discovery & Subagent Propagation in Core Skills**
  - **Target layers:** `skills`
  - **Scope:** Update `init-roadmap`, `plan-roadmap-milestone`, `review-changes`, and `prepare-release` (and their reference guides) to automatically load `.agents/project-skills/config.md` and the matching workflow overlay (Tier 1) or fall back to extracting domain lenses/steps from local `.agents/skills/*/SKILL.md` (Tier 2) without violating core safety contracts (for example, recording mutating commands from referenced audit skills under **Verification Gaps** during read-only reviews). Explicitly pass resolved review overlays and path-triggered companion skills into read-only `research` subagents spawned by `plan-roadmap-milestone` and `prepare-release`.
- `[x]` **Project Overlay Setup & Migration Skill (`configure-project-skills`)**
  - **Target layers:** `skills`, `manifest`, `docs`
  - **Scope:** Add a fifth bundled skill (`skills/configure-project-skills/SKILL.md`, shipped on `dist`) that inspects a consuming repository read-only (`AGENTS.md`, docs, CI checks, roadmap location, and existing `.agents/skills/*`) and presents an approval-gated plan to scaffold, audit, or migrate `.agents/project-skills/*.md` overlays without placeholders. Classify existing local skills into overlapping workflow skills (recommending **Extract & Retire** by default to avoid trigger collisions, with **Bridge** offered for multi-agent repos), companion hook skills (kept standalone and wired with trigger conditions), and unrelated standalone skills (left untouched).
- `[x]` **Onboarding Docs, Validation & `dist` Coverage**
  - **Target layers:** `docs`, `manifest`, `ci`
  - **Scope:** Update `AGENTS.md` (replacing the binary keep-or-replace overlap prompt with the overlay classification and `/configure-project-skills` handoff), `README.md`, and `plugin.json` metadata. Extend `scripts/validate.mjs` and unit tests (`scripts/*.test.mjs`) to verify the new overlay templates and ensure both `main` and dry-run `dist` validation pass with zero broken links.

---

## 4. Human-Readable Writing Skill (`content-formatting`) & Dogfooding *(Shipped — v1.3.0)*

- `[x]` **Project-Agnostic Content Formatting Skill (`content-formatting`)**
  - **Target layers:** `skills`, `manifest`
  - **Scope:** Add a sixth bundled skill (`skills/content-formatting/SKILL.md` with a progressive-disclosure reference under `skills/content-formatting/references/`, shipped on `dist`) focused strictly on project-agnostic human-readable product and documentation writing. Cover psycholinguistic clarity (Uniform Information Density, unpacking stacked noun compounds, short syntactic dependencies, concrete subjects and plain verbs, overt relativisers, with verified citations), stripping engineering/prompt context leakage, separating scannable overviews/landing copy from deeper guides, discovering each repository's spelling convention at runtime, and practical density budgets across `README.md`, release notes, docs, and product pages — excluding brand-specific examples and bespoke web-UI/CSS/scroll-spy layout rules. Explicitly define scope boundaries so agent-facing specs and contracts (`SKILL.md`, `AGENTS.md`, reference rubrics) are not rewritten as marketing copy.
- `[x]` **Optional Composition with Review, Release & Overlay Workflows**
  - **Target layers:** `skills`, `templates`
  - **Scope:** Document how consuming repositories can invoke `/content-formatting` standalone or wire it as a path-triggered companion skill in `.agents/project-skills/review.md` (read-only clarity checks on human-facing docs/copy diffs) and `.agents/project-skills/release.md` (user-facing release-notes polish) while keeping `review-changes`'s read-only guarantee and core safety contracts authoritative. Update `templates/project-skills/` only where genuinely helpful without introducing opinionated bloat.
- `[x]` **Dogfooding on `project-skills` Docs, Metadata & Local Overlays**
  - **Target layers:** `docs`, `manifest`
  - **Scope:** Dogfood `/content-formatting` selectively on `project-skills`'s own human-facing copy — tightening long multi-clause sentences, stacked noun compounds, and leaked internals in `README.md`, `CHANGELOG.md`, and `plugin.json`'s `description` while leaving agent-facing contract files (`skills/*/SKILL.md`, `references/*.md`, `AGENTS.md`) exact and concise. Add optional `.agents/project-skills/` overlays on `main` (excluded from `dist`) to dogfood the overlay contract and run `content-formatting` as a companion lens on human-facing doc and release changes.
- `[x]` **Onboarding Docs, Validation & `dist` Coverage**
  - **Target layers:** `docs`, `manifest`, `ci`
  - **Scope:** Update `AGENTS.md` (bundled-skill checklist and workflow pointers), `README.md` (What's Included table and usage section), and `plugin.json` metadata for all six bundled skills. Verify `scripts/validate.mjs`, `scripts/*.test.mjs`, and dry-run `dist` validation cover `skills/content-formatting/` cleanly with zero broken relative links and confirm `.agents/project-skills/` remains excluded from `dist`.

---

## 5. Multi-Provider Support & Portable Skill Packaging *(Shipped — v1.4.0)*

- `[x]` **Multi-Provider Plugin & Extension Manifests**
  - **Target layers:** `manifest`, `ci`
  - **Scope:** Ship verified native manifests alongside Antigravity's root `plugin.json` on both `main` and `dist`: `.claude-plugin/plugin.json` and `.claude-plugin/marketplace.json` for Claude Code, `gemini-extension.json` for Gemini CLI, and `.cursor-plugin/plugin.json` for Cursor. Keep root `plugin.json` strictly within Antigravity's supported field allowlist, and enforce strict schema validation and metadata/version parity across all provider manifests in `scripts/validate.mjs` and `scripts/*.test.mjs`.
- `[x]` **Self-Contained Skill Assets & Template Parity**
  - **Target layers:** `skills`, `templates`, `ci`
  - **Scope:** Bundle starter template copies inside skill `assets/` directories (`skills/init-roadmap/assets/ROADMAP.md` and `skills/configure-project-skills/assets/project-skills/{config,review,plan,release}.md`) per the open Agent Skills specification so standalone installations via `npx skills add`, `.agents/skills/`, or `.claude/skills/` resolve templates without escaping `skills/`. Keep root `templates/` intact for backwards compatibility and enforce content parity between root `templates/` and skill `assets/` in `scripts/validate.mjs`.
- `[x]` **Provider-Agnostic Skill Contracts & Multi-Harness Discovery**
  - **Target layers:** `skills`, `templates`
  - **Scope:** Generalise Antigravity-specific wording across `skills/*/SKILL.md` and `skills/*/references/*.md` (approval-gate artefacts, read-only review subagent delegation with in-context fallback, and provider-safe slash-command invocation) while keeping every core safety contract intact. Expand multi-provider local skill discovery in Tier-2 fallback and `configure-project-skills` across `.agents/skills/`, `.claude/skills/`, `.cursor/skills/`, `.codex/skills/`, `.gemini/skills/`, and `.github/skills/` while excluding installed copies of `project-skills`'s own bundled skills.
- `[x]` **Multi-Provider Docs, Validation & `dist` Coverage**
  - **Target layers:** `docs`, `manifest`, `ci`
  - **Scope:** Add `.claude-plugin`, `.cursor-plugin`, and `gemini-extension.json` to `DIST_ALLOWLIST_TYPES`, extend unit and live `dist` tests, and confirm dev-only files (including `.agents/`) stay excluded from `dist`. Update `README.md` (applying `content-formatting` clarity rules), `AGENTS.md`, `ROADMAP.md`, and `.agents/project-skills/` overlays to document multi-provider setup, maintenance, and releases across Antigravity, Claude Code, Gemini CLI, Cursor, Codex, GitHub Copilot, and `npx skills`.

---

## 6. Autonomous Multi-Milestone Delivery Orchestrator *(Shipped — v1.5.0)*

- `[x]` **Autonomous Batch Delivery Skill (`ship-milestones`) & Pre-Flight Contract**
  - **Target layers:** `skills`, `manifest`
  - **Scope:** Add a seventh bundled, strictly explicit-invocation orchestrator skill (`skills/ship-milestones/SKILL.md` with progressive-disclosure references under `skills/ship-milestones/references/`, shipped on `dist`) that runs a user-specified list or range of numbered milestones (for example `25-28` or `25, 26, 28`) sequentially by composing `plan-roadmap-milestone`, `review-changes`, and `prepare-release` without weakening their standalone approval-gated defaults. Require a single read-only pre-flight check before any edits — validating roadmap conformance, milestone existence and open status, clean working tree, target integration branch (explicitly warning or blocking on protected default/release branches unless confirmed), commit/push/tag policy, CI retry cap, and live CI-watcher reachability — behind one upfront confirmation gate (skippable only when the user provides explicit pre-authorisation in the invocation prompt).
- `[x]` **Sequential Handoffs, Release-Baseline Tracking & Provider-Agnostic CI Fix Loop**
  - **Target layers:** `skills`
  - **Scope:** Define deterministic per-milestone execution mechanics: run `plan-roadmap-milestone <n>` applying recommended defaults for non-blocking ambiguities while keeping every per-phase read-only `review-changes` subagent loop, fix/re-review cycle until `APPROVE`, and final holistic verification strictly mandatory; commit verified milestone implementation before invoking `prepare-release <n>`; track the prior milestone's release-prep commit SHA as the explicit baseline ref when chaining untagged milestones on an integration branch (preventing duplicate release notes) while honouring the confirmed tag/no-tag policy; and push to the confirmed branch, watching CI via runtime-discovered tooling (such as GitHub Actions, GitLab CI, or overlay-declared commands — never hardcoding a single platform). On CI failure, inspect failing logs, fix root causes locally, run verification plus a quick read-only `review-changes` pass on the fix, commit and push, and re-watch until green (bounded by the configured retry cap) before advancing to the next milestone.
- `[x]` **Autonomous Decision Log, Hard-Stop Circuit Breakers, Resumability & Overlay Integration**
  - **Target layers:** `skills`, `templates`, `docs`
  - **Scope:** Specify a structured **Autonomous Decision Log** (recording every recommended default chosen in lieu of pausing, alternatives considered, rationale, commit SHAs, version bumps, and CI run results) plus strict hard-stop circuit breakers (missing credentials or permissions, unexpected dirty working tree, destructive or irreversible migrations, genuine requirement conflicts with no safe default, or exhausted CI retries) that halt cleanly with a resumable checkpoint summary so a follow-up run can resume from the exact unfinished milestone. Support thin-context delegation to fresh subagents where the client supports it (with clean in-context fallback). Extend `.agents/project-skills/` templates (`templates/project-skills/` kept in exact sync with `skills/configure-project-skills/assets/project-skills/`) and `skills/configure-project-skills/references/overlay-contract.md` with optional declarative integration-branch / CI-watch metadata and updated exact-name collision and Tier-2 exclusion lists, explicitly preserving safety-contract precedence so overlays can never auto-enable unattended mode or bypass pre-flight checks.
- `[x]` **Multi-Provider Docs, Manifest Parity, Validation & `dist` Coverage**
  - **Target layers:** `docs`, `manifest`, `ci`
  - **Scope:** Update `README.md` (applying `content-formatting` clarity rules and documenting explicit invocation and safety boundaries), `AGENTS.md` (bundled-skill checklist, safety contracts, and workflow pointers), and manifest `description` / `keywords` fields in strict parity across `plugin.json`, `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, `gemini-extension.json`, and `.cursor-plugin/plugin.json`. Extend `scripts/validate.mjs`, `scripts/validate.test.mjs`, and `scripts/build-dist.test.mjs` to validate `skills/ship-milestones/`, enforce `skills/` relative-link containment and template sync parity, and confirm both `main` and dry-run `dist` validation pass with zero broken links and `.agents/` excluded from `dist`.

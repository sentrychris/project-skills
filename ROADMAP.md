# Project Roadmap

This document tracks prioritised milestones and deliverables for **project-skills** (current release: **v1.1.0**).

> **For contributors & AI coding agents:** Consult this roadmap before planning or scoping feature work, work through numbered milestones in order unless redirected, and keep item statuses, checkboxes, and release versions up to date as work moves from planning to shipped releases. This file lives on the `main` development branch only and is excluded from the clean `dist` consumer branch.

## Status Legend

- `[ ]` **Planned** — Accepted into the roadmap; not yet started.
- `[~]` **In Progress** — Actively being designed, implemented, or verified on a working branch.
- `[x]` **Shipped** — Merged to the default branch and released (annotated with `vX.Y.Z`).

## Architecture Layers

- **`manifest`** — Plugin manifest, metadata, and visual assets (`plugin.json`, `assets/`).
- **`skills`** — Reusable Antigravity skills and reference rubrics (`skills/`).
- **`templates`** — Starter templates for consuming repositories (`templates/`).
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

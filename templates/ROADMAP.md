# Project Roadmap

This document tracks prioritised milestones and deliverables for **<Project Name>** (current release: **v0.1.0**).

> **For contributors & AI coding agents:** Consult this roadmap before planning or scoping feature work, work through numbered milestones in order unless redirected, and keep item statuses, checkboxes, and release versions up to date as work moves from planning to shipped releases.

## Status Legend

- `[ ]` **Planned** — Accepted into the roadmap; not yet started.
- `[~]` **In Progress** — Actively being designed, implemented, or verified on a working branch.
- `[x]` **Shipped** — Merged to the default branch and released (annotated with `vX.Y.Z`).

## Architecture Layers *(Optional)*

List the primary subsystems or layers in this repository so milestones can declare which areas they touch (and match any local `.agents/skills/`):

- **`core`** — Domain logic, data model, storage, and public API (`src/`).
- **`ui`** — Frontend or desktop interface (`web/`, `ui/`).
- **`infra`** — Build, CI, packaging, and deployment (`.github/`, `scripts/`).

---

## 1. Foundation & Core Workflow *(Next Up)*

- `[ ]` **Initial Deliverable One**
  - **Target layers:** `core`
  - **Scope:** Describe the user-visible capability, invariants, persistence or API shape, and acceptance criteria clearly enough to plan and verify cleanly.
- `[ ]` **Initial Deliverable Two**
  - **Target layers:** `core`, `ui`
  - **Scope:** Describe the next slice of Milestone 1 and how it integrates with Deliverable One.

---

## 2. Polish & Operational Readiness *(Planned)*

- `[ ]` **Follow-up Deliverable**
  - **Target layers:** `core`, `ui`, `infra`
  - **Scope:** Describe the next prioritised milestone's scope and completion criteria.

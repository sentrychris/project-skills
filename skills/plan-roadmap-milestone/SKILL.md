---
name: plan-roadmap-milestone
description: >-
  Plan and implement a numbered milestone from a project's ROADMAP.md using an
  approval-gated phased plan, per-phase read-only review/fix/re-review loops
  (Blockers, Warnings, Suggestions, and Nits), and a final holistic review.
  Use whenever the user runs `/plan @ROADMAP.md <n>`, `/plan @roadmap.md <n>`,
  `/plan-roadmap-milestone <n>`, or asks to plan and build a numbered roadmap
  milestone end to end. Requires a ROADMAP.md in the target repository.
---

# Plan & Execute Roadmap Milestone

Turn a numbered milestone from a project's `ROADMAP.md` into an approval-gated
phased implementation plan, execute each phase with a strict read-only
review/fix/re-review loop, and finish with a holistic final review and full
verification.

Read [references/roadmap-contract.md](./references/roadmap-contract.md) for the
expected `ROADMAP.md` structure and project-discovery checklist.

## Prerequisite: A Project Roadmap

This workflow **requires** a roadmap file in the target repository:

1. **Locate the roadmap file:**
   - Use the file explicitly referenced by the user (for example `@ROADMAP.md`,
     `@roadmap.md`, or `@docs/ROADMAP.md`).
   - Otherwise look for `ROADMAP.md` (or `roadmap.md`) at the repository root.
     If **both** `ROADMAP.md` and `roadmap.md` exist, stop and ask which file
     is canonical before continuing.
2. **If no roadmap file exists:**
   - **Stop immediately** — do not invent milestones or edit project code.
   - Tell the user that this workflow requires a `ROADMAP.md` with numbered
     milestones (`## 1. ...`), and offer to scaffold one using
     [init-roadmap](../init-roadmap/SKILL.md) (starting from
     [templates/ROADMAP.md](../../templates/ROADMAP.md)) once they share their
     initial goals or milestone outline.
3. **Verify roadmap structure & resolve milestone `<n>`:**
   - If the existing roadmap does not conform to
     [references/roadmap-contract.md](./references/roadmap-contract.md) (for
     example, missing numbered milestone headings, missing actionable
     checkboxes, or unfilled template placeholders), **stop** and offer to run
     [init-roadmap](../init-roadmap/SKILL.md) to audit and minimally align it
     before planning.
   - Extract `<n>` from the prompt (for example, `3` from `/plan @ROADMAP.md 3`
     or `/plan-roadmap-milestone 3`).
   - If no `<n>` was supplied, read the roadmap, list the open numbered
     milestones (`[ ]` or `[~]`), and ask which milestone to target before
     planning.
   - If section `## <n>.` does not exist, report the available milestone
     numbers and stop.
   - If every item in Milestone `<n>` is already marked shipped (`[x]`), stop
     and confirm with the user before re-opening or modifying it.

## Procedure

### 1. Discover Project Context & Plan (No Code Edits Yet)

1. Read Milestone `## <n>. ...` in `ROADMAP.md`, capturing every feature item,
   its scope, acceptance criteria, and any declared **Target layers** or
   components.
2. Discover the repository's own conventions and tooling (see
   [references/roadmap-contract.md](./references/roadmap-contract.md)):
   - Read repository instruction files if present (`AGENTS.md`, `GEMINI.md`,
     `CLAUDE.md`, `README.md`, `CONTRIBUTING.md`).
   - Read relevant architecture, design, or API docs under `docs/` or the repo
     root.
   - Check `.agents/skills/` (and any workspace plugins) for project-specific
     skills matching the touched layers or verification flow, and read their
     `SKILL.md` files before planning.
   - Identify the repository's exact format, lint, type-check, test, and build
     commands from `AGENTS.md`, `.github/workflows/`, or project manifests.
3. Inspect the relevant source files so the plan reflects the current codebase
   accurately rather than assumptions.
4. Create a structured, phased **implementation plan** artifact requesting user
   approval (`RequestFeedback: true`). Break Milestone `<n>` into cleanly
   scoped, independently verifiable phases, specifying for each phase:
   - Goal and exact roadmap items covered.
   - Files to add or modify across all affected layers.
   - Key invariants, non-functional constraints, and edge cases from the
     project's own docs/rules.
   - Automated tests (unit, integration, UI/visual, or E2E as appropriate) and
     the exact verification commands to run.
   - Documentation and `ROADMAP.md` status updates (`[~]` while in progress on
     a development branch, or `[x]` if the repo's convention marks completion on
     the PR).
5. **Wait for explicit user approval** before editing any repository files. If
   the milestone contains genuine product or architectural ambiguity, clarify
   those decisions up front rather than guessing.

### 2. Phase-by-Phase Execution & Read-Only Review Loop

Once the plan is approved, execute **one phase at a time**:

1. **Implement the phase** completely, including tests and matching doc updates
   for any changed behaviour.
2. **Verify the phase** using the relevant build, format, lint, type-check, and
   test commands discovered in Step 1.
3. **Run a strictly read-only review** using the bundled
   [review-changes](../review-changes/SKILL.md) skill:
   - **Preferred:** Delegate the review to a fresh read-only `research`
     subagent (passing the absolute path to
     `skills/review-changes/SKILL.md`, the phase goal, the milestone criteria,
     the touched files, and any project invariants from `AGENTS.md`/docs).
     Using a read-only subagent gives fresh eyes without author bias and
     enforces read-only access in the sandbox.
   - **Fallback (if subagents are unavailable):** Perform the review directly
     following `skills/review-changes/SKILL.md` strictly read-only before
     making any fixes.
   - Ensure findings are categorised into **Blockers**, **Warnings**,
     **Suggestions**, and **Nits**.
4. **Fix all findings** from the review (blockers, warnings, suggestions, and
   nits; only skip a nit/suggestion if it directly conflicts with an explicit
   user requirement, and state why) and re-run the phase verification checks.
5. **Re-review the updated phase diff** (read-only) to confirm every finding is
   resolved and no regressions were introduced. Only advance to the next phase
   once the re-review returns `APPROVE` (clean).

### 3. Final Holistic Review & Full Verification

When all phases are complete:

1. Perform a **final read-only holistic review** (`review-changes`, again
   preferring a fresh `research` subagent) across the entire milestone diff
   checking:
   - Every bullet and scope requirement in `ROADMAP.md` section `## <n>.`.
   - Cross-phase interactions and edge cases between phases.
   - Documentation accuracy, `ROADMAP.md` checkbox/status consistency, and
     project conventions (`AGENTS.md`, style, spelling, safety comments, etc.).
   - Working-tree cleanliness (`git status`: no stray scratch files, accidental
     lockfile/version churn, or debug leftovers).
2. Run the project's **full verification / CI suite** (or its local verification
   skill/script if the project provides one).
3. Fix any remaining blockers, warnings, suggestions, or nits, re-review, and
   re-verify until completely clean.
4. Report a concise final summary covering:
   - Completed phases and key files changed.
   - Review findings fixed per phase and in the final review.
   - Exact verification commands run and their results.
5. Do **not** commit or push changes unless the user explicitly asks.

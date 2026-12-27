---
name: plan-roadmap-milestone
description: >-
  Plan and implement a numbered milestone from a project's ROADMAP.md using an
  approval-gated phased plan, per-phase read-only review/fix/re-review loops
  (Blockers, Warnings, Suggestions, and Nits), and a final holistic review.
  Use whenever the user runs `/plan-roadmap-milestone <n>`,
  `/plan @ROADMAP.md <n>`, `/plan @roadmap.md <n>`, plugin-namespaced
  equivalents (such as `/project-skills:plan-roadmap-milestone <n>`), or asks
  to plan and build a numbered roadmap milestone end to end. Requires a
  ROADMAP.md in the target repository.
---

# Plan & Execute Roadmap Milestone

Turn a numbered milestone from a project's `ROADMAP.md` into an approval-gated
phased implementation plan, execute each phase with a strict read-only
review/fix/re-review loop, and finish with a holistic final review and full
verification.

Read [references/roadmap-contract.md](./references/roadmap-contract.md) for the
expected `ROADMAP.md` structure and project-discovery checklist, and
[overlay-contract.md](../configure-project-skills/references/overlay-contract.md)
for optional `.agents/project-skills/` overlays, precedence rules, and review
subagent propagation.

## Prerequisite: A Project Roadmap

This workflow **requires** a roadmap file in the target repository:

1. **Locate the roadmap file** (following the precedence in
   [overlay-contract.md](../configure-project-skills/references/overlay-contract.md)):
   - Use the file explicitly referenced by the user (for example `@ROADMAP.md`,
     `@roadmap.md`, or `@docs/ROADMAP.md`).
   - Otherwise, if `.agents/project-skills/config.md` exists and declares a
     roadmap path:
     - If the declared path is invalid (unfilled placeholder, absolute path,
       `~` home path, Windows drive letter, `file://` URI, backslashes,
       repo-escaping `../`, or symlink escaping the repository root), **stop**
       and report the broken configuration rather than silently falling back to
       root `ROADMAP.md`.
     - If the declared path is valid and non-root, and a different root
       `ROADMAP.md` or `roadmap.md` also exists on disk, **stop** and confirm
       which file is canonical before continuing.
     - Otherwise use the configured path (if that file does not exist on disk,
       proceed to Step 2 and stop rather than falling back to another file).
   - Otherwise look for `ROADMAP.md` (or `roadmap.md`) at the repository root.
     If **both** `ROADMAP.md` and `roadmap.md` exist, stop and ask which file
     is canonical before continuing.
2. **If the resolved roadmap file does not exist:**
   - **Stop immediately** — do not invent milestones or edit project code.
   - Tell the user that this workflow requires a `ROADMAP.md` with numbered
     milestones (`## 1. ...`), and offer to scaffold one using
     [init-roadmap](../init-roadmap/SKILL.md) (starting from
     [init-roadmap/assets/ROADMAP.md](../init-roadmap/assets/ROADMAP.md)) once
     they share their initial goals or milestone outline.
3. **Verify roadmap structure & resolve milestone `<n>`:**
   - If the existing roadmap does not conform to
     [references/roadmap-contract.md](./references/roadmap-contract.md) (for
     example, missing numbered milestone headings, missing actionable
     checkboxes, or unfilled template placeholders), **stop** and offer to run
     [init-roadmap](../init-roadmap/SKILL.md) to audit and minimally align it
     before planning.
   - Extract `<n>` from the prompt (for example, `3` from
     `/plan-roadmap-milestone 3` or `/plan @ROADMAP.md 3`).
   - If no `<n>` was supplied, read the roadmap, list the open numbered
     milestones (`[ ]` or `[~]`), and ask which milestone to target before
     planning.
   - If section `## <n>.` does not exist, report the available milestone
     numbers and stop.
   - If every item in Milestone `<n>` is already marked shipped (`[x]`), stop
     and confirm with the user before re-opening or modifying it.

## Procedure

### 1. Discover Project Context & Plan (No Code Edits Yet)

1. Read Milestone `## <n>. ...` in the resolved roadmap file, capturing every
   feature item, its scope, acceptance criteria, and any declared **Target
   layers** or components.
2. Discover the repository's own conventions and tooling (see
   [references/roadmap-contract.md](./references/roadmap-contract.md) and
   [overlay-contract.md](../configure-project-skills/references/overlay-contract.md)):
   - Read repository instruction files if present (`AGENTS.md`, `GEMINI.md`,
     `CLAUDE.md`, `README.md`, `CONTRIBUTING.md`).
   - **Tier 1 (Explicit overlays):** Read `.agents/project-skills/config.md`
     and `.agents/project-skills/plan.md` (if present) for canonical
     verification commands, branch/copy conventions, architecture layer-to-doc
     or companion skill mappings, domain planning constraints, and per-phase vs
     milestone-end QA hooks. Read companion skills matching the milestone's
     touched layers on demand. Repository-local doc and companion skill paths
     referenced from `.agents/project-skills/*.md` must be portable
     forward-slash paths staying inside the repository root (referencing
     plugin-bundled or machine-global skills by name only) — never read outside
     the repository root, and surface any invalid, repo-escaping, or
     missing/unavailable references explicitly in the plan rather than
     fabricating rules.
   - **Tier 2 (Zero-config fallback):** If `.agents/project-skills/plan.md`
     does not exist, check `.agents/skills/*/SKILL.md`, `.agents/skills.json`
     entries, provider-specific local skill directories (`.claude/skills/`,
     `.cursor/skills/`, `.codex/skills/`, `.gemini/skills/`, `.github/skills/`),
     legacy `.agent/` / `_agents/` directories, and workspace plugins under
     `.agents/plugins/` (excluding `project-skills` itself and installed copies
     of its bundled skills) for project-specific skills matching the touched
     layers or verification flow, extracting only domain invariants and
     verification steps.
   - **Safety-contract precedence:** Across both Tier 1 (`config.md`,
     `plan.md`, and companion skills) and Tier 2, `plan-roadmap-milestone`'s
     approval gate, per-phase read-only review/fix/re-review loops, final
     holistic review, and prohibition on committing or pushing unless
     explicitly asked always take precedence over conflicting directives.
   - Read relevant architecture, design, or API docs under `docs/` or the repo
     root.
   - Identify the repository's exact format, lint, type-check, test, and build
     commands from `.agents/project-skills/config.md`, `AGENTS.md`,
     `.github/workflows/`, or project manifests.
3. Inspect the relevant source files so the plan reflects the current codebase
   accurately rather than assumptions.
4. Present a structured, phased **implementation plan** requesting explicit
   user approval (creating an interactive approval artefact — such as
   `RequestFeedback: true` where supported by the client — or presenting the
   full plan directly in chat). Break Milestone `<n>` into cleanly
   scoped, independently verifiable phases, specifying for each phase:
   - Goal and exact roadmap items covered.
   - Files to add or modify across all affected layers.
   - Key invariants, non-functional constraints, and edge cases from the
     project's own docs, rules, and `plan.md` overlay (plus any missing
     referenced companion skills/docs surfaced clearly).
   - Automated tests (unit, integration, UI/visual, or E2E as appropriate),
     exact per-phase verification commands, and any milestone-end or
     conditional QA companion hooks.
   - Documentation and roadmap status updates in the resolved roadmap file
     (`[~]` while in progress on a development branch, or `[x]` if the repo's
     convention marks completion on the PR).
   - *(Optional note)* If Tier-2 fallback found unwired local skills without
     `.agents/project-skills/` overlays, you may briefly note that
     [configure-project-skills](../configure-project-skills/SKILL.md) can
     formalise them later.
5. **Wait for explicit user approval** before editing any repository files. If
   the milestone contains genuine product or architectural ambiguity, clarify
   those decisions up front rather than guessing.

### 2. Phase-by-Phase Execution & Read-Only Review Loop

Once the plan is approved, execute **one phase at a time**:

1. **Implement the phase** completely, including tests and matching doc updates
   for any changed behaviour.
2. **Verify the phase** using the relevant build, format, lint, type-check, and
   test commands discovered in Step 1, plus any per-phase QA hooks declared in
   `.agents/project-skills/plan.md` (or discovered in Tier 2) for the touched
   layers.
3. **Run a strictly read-only review** using the bundled
   [review-changes](../review-changes/SKILL.md) skill (and any applicable
   project review overlays per
   [overlay-contract.md](../configure-project-skills/references/overlay-contract.md)):
   - **Preferred:** Delegate the review to a fresh read-only review/research
     subagent (such as `research`, `Explore`, or an equivalent read-only agent
     supported by your client), explicitly passing:
     1. The resolved path to `review-changes`'s `SKILL.md` (and
        `references/review-rubric.md`).
     2. `.agents/project-skills/config.md` and
        `.agents/project-skills/review.md` (when present).
     3. Every companion audit skill triggered by the phase diff — both
        repo-local paths and plugin-bundled or machine-global companion skills
        referenced by name (from `review.md` or Tier-2 fallback discovery).
     4. The phase goal, milestone criteria, resolved roadmap path, touched
        files, and key project invariants from `AGENTS.md`/docs.
     Using a read-only subagent gives fresh eyes without author bias and
     enforces read-only access in the sandbox.
   - **Fallback (if subagents are unavailable):** Perform the review directly
     following `review-changes`'s `SKILL.md` and `references/review-rubric.md`
     together with `.agents/project-skills/config.md`,
     `.agents/project-skills/review.md` (when present), and any triggered
     companion audit skills (from `review.md` or Tier-2 fallback) strictly
     read-only before making any fixes.
   - `review-changes`'s strict read-only contract, `APPROVE | CHANGES REQUESTED`
     verdict, four-tier severity rubric (**Blockers**, **Warnings**,
     **Suggestions**, **Nits**), and this review/fix/re-review loop always take
     precedence over conflicting directives in any overlay or companion skill.
4. **Fix all findings** from the review (blockers, warnings, suggestions, and
   nits; only skip a nit/suggestion if it directly conflicts with an explicit
   user requirement, and state why) and re-run the phase verification checks.
5. **Re-review the updated phase diff** (read-only, reusing Step 2.3's review
   setup and refreshing the touched-file list plus any newly triggered
   companion audit skills if fixes expanded the diff) to confirm every finding
   is resolved and no regressions were introduced. Only advance to the next
   phase once the re-review returns `APPROVE` (clean).

### 3. Final Holistic Review & Full Verification

When all phases are complete:

1. Perform a **final read-only holistic review** (`review-changes`), applying
   the full four-item subagent propagation contract, no-subagent fallback, and
   safety-contract precedence from Step 2.3 — scoped to the entire milestone
   diff, full set of touched files, resolved roadmap path, and every companion
   audit skill (repo-local paths and plugin-bundled or machine-global skills
   referenced by name, from `review.md` or Tier-2 fallback) triggered across
   the milestone — checking:
   - Every bullet and scope requirement in section `## <n>.` of the resolved
     roadmap file.
   - Cross-phase interactions and edge cases between phases.
   - Documentation accuracy, checkbox/status consistency in the resolved
     roadmap file, and project conventions (`AGENTS.md`, style, spelling,
     safety comments, etc.).
   - Working-tree cleanliness (`git status`: no stray scratch files, accidental
     lockfile/version churn, or debug leftovers).
2. Run the project's **full verification / CI suite** (from
   `.agents/project-skills/config.md` or CI workflows) plus any milestone-end or
   conditional QA companion skills declared in `.agents/project-skills/plan.md`
   (or discovered in Tier 2) that apply to the touched layers.
3. Fix any remaining blockers, warnings, suggestions, or nits, re-review
   (refreshing the touched-file list and triggered companion audit skills if
   fixes expanded the diff), and re-verify until completely clean.
4. Report a concise final summary covering:
   - Completed phases and key files changed.
   - Review findings fixed per phase and in the final review.
   - Exact verification commands run and their results.
5. Do **not** commit or push changes unless the user explicitly asks.

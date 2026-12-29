---
name: review-changes
description: >-
  Perform a strictly read-only critical code review of uncommitted changes, a
  commit range, a branch/PR diff, or a roadmap milestone phase. Never modifies
  files or repository state. Reports an explicit verdict and actionable
  findings categorised into Blockers, Warnings, Suggestions, and Nits. Use when
  the user runs `/review-changes`, asks for a read-only code review, or when
  `plan-roadmap-milestone`, `prepare-release`, or `ship-milestones` delegates
  a phase, milestone, release-prep, or CI-fix review.
---

# Read-Only Code & Diff Review

Perform a thorough, strictly **read-only** review of code, tests, and
documentation changes, and return a structured report that the author (or parent
agent) can act on directly.

Read [references/review-rubric.md](./references/review-rubric.md) for severity
definitions and cross-cutting review checks, and
[overlay-contract.md](../configure-project-skills/references/overlay-contract.md)
for optional `.agents/project-skills/` review overlays, companion audit
triggers, and safety-contract precedence.

## Strict Read-Only Contract

- **NEVER** create, edit, delete, format, stage, commit, stash, checkout, or
  patch any file in the repository.
- **NEVER** call write/edit tools or run commands that mutate files or git
  state (for example, `cargo fmt` without `--check`, `eslint --fix`, `prettier
  --write`, `npm install`, `git apply`, or scripts that generate files inside
  the working tree).
- **ONLY** use read-only inspection: reading files, searching code, and
  read-only git commands (`git status`, `git diff`, `git log`, `git show`,
  `git grep`, `git ls-files`).
- **Safety-contract precedence:** Across both Tier-1 overlays
  (`.agents/project-skills/config.md`, `.agents/project-skills/review.md`, and
  triggered companion skills) and Tier-2 fallback skills, this strict read-only
  contract, the `APPROVE | CHANGES REQUESTED` verdict, and the four-tier
  severity rubric always take precedence. If an overlay or companion skill
  lists build, test, format, or mutating commands, **do not run them** — apply
  only its read-only inspection checklists and record the unrun commands under
  **Verification Gaps**.
- When this skill is invoked from a parent agent (such as
  `plan-roadmap-milestone`, `prepare-release`, or `ship-milestones`), running
  inside a fresh read-only review/research subagent (such as `research`,
  `Explore`, or an equivalent read-only agent) is preferred so the sandbox
  enforces read-only execution as well.

## Procedure

### 1. Establish Review Scope & Project Context

1. Identify the exact target of the review:
   - Uncommitted working tree changes (`git status --short`, `git diff`,
     `git diff --cached`, plus any untracked new files).
   - A specific commit range (`git diff <base>..HEAD` and `git log --oneline <base>..HEAD`).
   - A specific set of files, PR, or roadmap milestone phase supplied by the
     caller.
   - If nothing is changed and no range/files were specified, report that the
     working tree is clean and ask what range or PR to review.
2. Read the repository's rules and relevant context first so findings reflect
   real project invariants rather than generic style preferences:
   - `AGENTS.md`, `GEMINI.md`, or `CLAUDE.md` (if present).
   - **Tier 1 (Explicit overlays):** Read `.agents/project-skills/config.md`
     and `.agents/project-skills/review.md` (when present, or when passed by a
     parent agent) for domain review lenses, conditional companion audit skill
     triggers, and domain verification gaps to flag. Read every companion audit
     skill triggered by the diff's touched files or areas on demand (both
     repo-local paths and plugin-bundled or machine-global skills referenced by
     name, including any passed by a parent agent). Validate that every
     repo-local doc or companion skill path is a portable forward-slash path
     staying inside the repository root (no absolute paths, `~` home paths,
     Windows drive letters, `file://` URIs, backslashes, repo-escaping `../`,
     or symlinks escaping the repository root) — never read outside the
     repository root, and report any invalid, repo-escaping, or
     missing/unavailable overlay, doc, or companion skill reference under
     **Verification Gaps** rather than fabricating rules.
   - **Tier 2 (Zero-config fallback):** If `.agents/project-skills/review.md`
     does not exist (and no review overlay was passed by a parent agent),
     inspect local `.agents/skills/*/SKILL.md`, `.agents/skills.json` entries,
     provider-specific local skill directories (`.claude/skills/`,
     `.cursor/skills/`, `.codex/skills/`, `.gemini/skills/`, `.github/skills/`),
     legacy `.agent/` / `_agents/` directories, and workspace plugins under
     `.agents/plugins/` (excluding `project-skills` itself and installed copies
     of its bundled skills) for domain review or audit skills covering the
     modified areas, extracting only their read-only inspection checklists and
     invariants.
   - Relevant roadmap section when reviewing milestone or release work,
     resolving the roadmap path per
     [overlay-contract.md](../configure-project-skills/references/overlay-contract.md):
     use an explicit user `@path` or a resolved roadmap path passed by a parent
     agent; otherwise, if `.agents/project-skills/config.md` exists and
     declares a roadmap path, use it (never falling back to root `ROADMAP.md`
     or reading outside the repository if that configured path is invalid,
     conflicts with an existing root `ROADMAP.md` / `roadmap.md`, or is missing
     on disk — stop or flag the discrepancy under **Verification Gaps**
     instead); otherwise use root `ROADMAP.md` or `roadmap.md` (stopping or
     flagging under **Verification Gaps** if both exist on a case-sensitive
     filesystem).
   - Matching architecture or design docs covering the modified areas.

### 2. Inspect the Diff and Surrounding Context

1. Read the **entire** diff across all modified and newly added files — never
   review only a diff summary.
2. Read surrounding unmodified code in touched files (callers, callees,
   sibling platform/feature branches, config schemas, tests, and docs) to catch:
   - Missed call sites, feature/platform parity gaps, or asymmetric handling.
   - Concurrency, lifecycle, re-entrancy, or resource-cleanup bugs.
   - Unhandled error paths, panics/crashes on external input, or security
     regressions.
   - Missing or weak test coverage for changed behaviour and edge cases.
   - Stale documentation, untracked scratch files, or debug leftovers.
3. Evaluate every issue against
   [references/review-rubric.md](./references/review-rubric.md) together with
   all discovered domain review lenses and triggered companion audit
   checklists, assigning one of four severities: **Blocker**, **Warning**,
   **Suggestion**, or **Nit**. Record domain checks from `review.md`, any unrun
   build/test/format/mutating commands from overlays or companion skills, and
   any missing or invalid overlay, doc, or companion skill references under
   **Verification Gaps**.
4. Verify every claim directly against the code you read. Do not report
   speculative or unverified issues, and do not invent findings just to fill a
   section.

### 3. Deliver the Read-Only Review Report

Structure the report concisely using this template:

```markdown
## Review Verdict: APPROVE | CHANGES REQUESTED

**Scope:** <branch / commit range / uncommitted files / milestone phase>

### Blockers
- **`<file>` (`<symbol or area>`)**: <clear problem statement and root cause>.
  - **Fix:** <concrete recommended change>.

### Warnings
- ...

### Suggestions
- ...

### Nits
- ...

### Verification Gaps
- <tests, platform builds, domain checks flagged by `review.md`, unrun commands from overlays or companion skills, or invalid/missing overlay, doc, or companion skill references — or "None noted.">
```

- Omit empty severity headings or write `None.` under each empty category so
  the status is unmistakable.
- Use `APPROVE` only when there are **zero Blockers and zero Warnings** (or
  when a re-review confirms all prior findings are resolved cleanly).
- *(Optional note)* If Tier-2 fallback found unwired local review or audit
  skills without `.agents/project-skills/review.md`, you may briefly note that
  [configure-project-skills](../configure-project-skills/SKILL.md) can
  formalise them into a dedicated review overlay.
- Never modify files to "help out" — hand the structured report back cleanly.

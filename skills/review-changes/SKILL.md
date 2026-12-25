---
name: review-changes
description: >-
  Perform a strictly read-only critical code review of uncommitted changes, a
  commit range, a branch/PR diff, or a roadmap milestone phase. Never modifies
  files or repository state. Reports an explicit verdict and actionable
  findings categorised into Blockers, Warnings, Suggestions, and Nits. Use when
  the user runs `/review-changes`, asks for a read-only code review, or when
  `plan-roadmap-milestone` or `prepare-release` delegates a phase, milestone,
  or release-prep review.
---

# Read-Only Code & Diff Review

Perform a thorough, strictly **read-only** review of code, tests, and
documentation changes, and return a structured report that the author (or parent
agent) can act on directly.

Read [references/review-rubric.md](./references/review-rubric.md) for severity
definitions and cross-cutting review checks.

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
- When this skill is invoked from a parent agent (such as
  `plan-roadmap-milestone` or `prepare-release`), running inside a read-only
  `research` subagent is preferred so the sandbox enforces read-only execution
  as well.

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
   - Relevant `ROADMAP.md` milestone section (when reviewing milestone work).
   - Matching architecture/design docs or local `.agents/skills/*/SKILL.md`
     covering the modified areas.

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
   [references/review-rubric.md](./references/review-rubric.md) and assign one
   of four severities: **Blocker**, **Warning**, **Suggestion**, or **Nit**.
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
- <tests, platform builds, or checks that appear missing or should be run after fixes — or "None noted.">
```

- Omit empty severity headings or write `None.` under each empty category so
  the status is unmistakable.
- Use `APPROVE` only when there are **zero Blockers and zero Warnings** (or
  when a re-review confirms all prior findings are resolved cleanly).
- Never modify files to "help out" — hand the structured report back cleanly.

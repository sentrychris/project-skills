---
name: prepare-release
description: >-
  Turn completed roadmap milestones and Git commit history into structured
  release notes, changelog entries, version-bump checklists, and ROADMAP.md
  status updates while respecting each repository's own release process. Never
  commits, tags, publishes, or pushes unless explicitly asked. Use whenever the
  user runs `/prepare-release` (optionally with a version or milestone number)
  or asks to prepare a release, draft release notes or a changelog, or update
  ROADMAP.md for a shipped release.
---

# Prepare Release & Changelog

Assemble a verified, approval-gated release preparation package — release notes,
changelog updates, version bumps, `ROADMAP.md` updates, and a tailored release
checklist — grounded strictly in real Git history and repository conventions.

Read [references/release-checklist.md](./references/release-checklist.md) for
the discovery checklist, versioning guide, release notes rubric, and pre-tag
checklist template.

## Core Safeguards

- **Never commit, create Git tags, publish releases or packages, or push unless
  explicitly asked.** Prepare and verify edits locally, then hand back the
  exact next commands for the user to approve or run.
- **Never fabricate changes.** Every bullet in release notes, changelogs, or
  `ROADMAP.md` `[x]` updates must trace directly to real commits, diffs, or
  verified files in the repository.
- **Respect each repository's own release process.** Discover versioning scheme,
  branch rules, version-bearing files, release workflows, and local
  `.agents/skills/` dynamically — never hardcode a language, package manager, or
  publishing tool.
- **Approval gate before modifying files.** Present the target version,
  readiness findings, draft release notes, and exact planned file edits first;
  wait for explicit user confirmation before editing repository files.
- **Never clobber unrelated uncommitted work.** Flag dirty working-tree state
  before making any edits.

## Procedure

### 1. Discover Release Context & Evidence (Read-Only)

1. Inspect Git state (when inside a Git repository):
   - If the workspace is **not** a Git repository, stop and report that commit
     and tag history is unavailable, offering to draft release notes strictly
     from `ROADMAP.md` or user-supplied scope instead.
   - Verify `HEAD` resolves (`git rev-parse --verify HEAD`); if the repository
     is unborn (zero commits), stop and report that there are no commits to
     release.
   - Check `git status --short`, `git branch --show-current` (noting detached
     `HEAD` explicitly if empty), and `git rev-parse --is-shallow-repository`.
     If the clone is shallow, warn and stop before drafting from truncated
     history (never run `git fetch --unshallow` unasked).
   - Resolve the baseline commit/tag:
     - Use a user-specified base ref if provided.
     - Otherwise inspect reachable tags filtered to the repository's (or target
       package's) release-tag pattern using
       `git -c versionsort.suffix=- tag --merged HEAD --sort=-v:refname` (for
       SemVer tags, so pre-release tags such as `v1.0.0-rc.1` do not sort above
       `v1.0.0`). Confirm the baseline with the user if pre-release or
       non-SemVer tags make it ambiguous.
     - **With a baseline ref `<base>`:** collect `git log --oneline <base>..HEAD`
       and `git diff --stat <base>..HEAD`.
     - **First release (no prior release tag and no user-supplied base ref):**
       collect full history inclusively with `git log --oneline HEAD` and
       `git log --stat HEAD` (never `<initial>..HEAD`, which omits the initial
       commit).
     - Inspect commit bodies or key diffs (`git show <sha>`) where commit
       subjects are brief.
2. Discover the repository's own release conventions (see
   [references/release-checklist.md](./references/release-checklist.md)):
   - Read repository guidance if present (`AGENTS.md`, `GEMINI.md`, `CLAUDE.md`,
     `CONTRIBUTING.md`, `RELEASING.md`, and `CHANGELOG.md` or the repository's
     existing changelog file such as `HISTORY.md` / `RELEASES.md`).
   - Inspect release and verification workflows (for example under
     `.github/workflows/` or equivalent) to learn exact CI checks and what
     triggers a release (tag push, release branch, manual dispatch, etc.).
   - Check `.agents/skills/` and workspace plugins for project-specific release,
     packaging, or downstream sync skills so they are included in the release
     checklist without hardcoding.
   - Resolve the roadmap file (if any):
     - If the user explicitly references a path (for example `@ROADMAP.md` or
       `@docs/ROADMAP.md`), use that exact path directly.
     - Otherwise check the repository root for `ROADMAP.md` and `roadmap.md`:
       if **both** exist, stop and ask which is canonical. If neither exists,
       continue cleanly from commit history unless a milestone number was
       explicitly requested.
   - Discover version-bearing files belonging to the target project or package
     (manifests, plugin metadata, lockfiles, `ROADMAP.md` release header, etc.),
     **excluding** third-party or embedded trees (such as `.agents/plugins/`,
     Git submodules, vendored dependencies, and test fixtures) unless releasing
     that embedded component itself. If the repository is a monorepo with
     independently versioned packages and no package was specified, ask which
     package(s) are being released and scope tags, commits, and version files
     accordingly.
3. Resolve the target version, milestone argument, and release scope:
   - **If a milestone number `<n>` was supplied** (for example
     `/prepare-release 2`): require the roadmap file, verify section `## <n>.`
     (or accepted variant per `roadmap-contract.md`) exists — reporting
     available milestones and stopping if missing — and cross-check every item
     in Milestone `<n>` against commits and files so incomplete items are
     flagged in Readiness Findings rather than silently skipped or marked `[x]`.
   - Use the user-supplied target version if given; otherwise recommend the next
     version following the repository's existing versioning scheme (see
     [references/release-checklist.md](./references/release-checklist.md)).
   - Check that the target tag does not already exist locally (`git tag -l
     "<tag>"`) or on the release remote using the strictly read-only
     `git ls-remote --tags <remote> "refs/tags/<tag>"` (never `git fetch`;
     inspect `git remote` and confirm which remote to check if multiple remotes
     exist). If the remote check fails (offline, auth, timeout), degrade
     gracefully and record the remote tag check as **unverified** in Readiness
     Findings.
   - If a baseline ref exists, `HEAD` equals that baseline (zero commits since
     baseline), and no unreleased roadmap changes exist, report that there is
     nothing new to release and stop. (When maintenance or chore-only commits
     exist since baseline, surface them to the user rather than silently
     aborting.)

### 2. Readiness & Consistency Audit (Read-Only)

Check and surface any gaps before proposing edits:

- **Branch & working tree:** Note whether the active branch matches the
  repository's release branch convention (or is a detached `HEAD`) and whether
  uncommitted changes exist.
- **Version parity & tag status:** Flag any version drift across the target
  project/package's owned version-bearing files, an already-existing local or
  remote tag, or an unverified remote tag check.
- **Roadmap alignment (when a roadmap exists):** Cross-check completed items and
  target milestones against actual commits and repository files so unshipped
  work is never marked `[x]` and shipped work is not overlooked. Follow the
  conventions in
  [roadmap-contract.md](../plan-roadmap-milestone/references/roadmap-contract.md).
- **Verification checks:** List the repository's exact format, lint, type-check,
  test, and build checks that must pass before tagging.

### 3. Draft Release Package & Request Approval (No Edits Yet)

Present a concise, reviewable release-prep proposal containing:

1. **Release summary:** Baseline (`<prev-tag>` or initial full history) → target
   version, commit count, active branch, and completed milestone(s) or
   package(s) covered.
2. **Readiness findings:** Any dirty working-tree files, branch/version
   mismatches, unverified remote tag checks, or roadmap discrepancies to
   resolve.
3. **Draft release notes / changelog entry:** Structured user-facing notes
   matching the repository's existing changelog style (`CHANGELOG.md`,
   `HISTORY.md`, `RELEASES.md`, or the template in
   [references/release-checklist.md](./references/release-checklist.md)), with
   breaking changes and upgrade notes surfaced first.
4. **Proposed file edits:**
   - **`ROADMAP.md` (if present):** Update the header `current release` version
     (if present) and flip verified completed items from `[~]` (or `[ ]`) to
     `[x]`, matching the file's existing version-annotation convention
     (item-level `vX.Y.Z` and/or milestone-heading annotation). Only mark a
     milestone heading shipped — and promote the next open milestone to
     `*(Next Up)*` (avoiding duplicate `*(Next Up)*` labels) — when **every**
     item in that milestone is verified `[x]`.
   - **Changelog (`CHANGELOG.md`, `HISTORY.md`, or `RELEASES.md`):** Update only
     if the repository already maintains one or the user explicitly requests
     creating one.
   - **Version-bearing files:** List every owned file to bump for the target
     project/package (plus any repo-native lockfile refresh command required).
5. **Tailored release & tagging checklist:** Exact verification commands, commit
   and tag conventions, release workflow steps, and any discovered local
   post-release skills.

If the user requested draft release notes only, no file edits are needed, or the
user declines edits at this gate, deliver the copy-ready release notes and
checklist and stop cleanly without entering Step 4. Otherwise **wait for
explicit user confirmation** on the target version and proposed edits before
modifying any files.

### 4. Apply Approved Edits, Verify & Hand Back

Once the user approves the release-prep edits:

1. Apply only the approved file changes, preserving existing formatting,
   spelling conventions, and unrelated edits.
2. Run the repository's full verification / CI suite discovered in Step 1.
3. Run a **strictly read-only review** of the release-prep diff using
   [review-changes](../review-changes/SKILL.md):
   - **Preferred:** Delegate to a fresh read-only `research` subagent.
   - **Fallback (if subagents are unavailable):** Perform the review directly
     following `skills/review-changes/SKILL.md` strictly read-only.
   - Catch version mismatches, broken relative links, inconsistent roadmap
     statuses, or stray churn. If any findings are reported, fix them,
     re-run verification, **and re-review** until `review-changes` returns
     `APPROVE`.
4. Deliver the final handoff summary with:
   - Exact files modified and verification command results.
   - Final copy-ready release notes.
   - The exact commit, tag, push, and post-release commands matching the
     repository's workflow — **do not** run `git commit`, `git tag`, publish, or
     `git push` unless the user explicitly instructs you to.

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
checklist template, and
[overlay-contract.md](../configure-project-skills/references/overlay-contract.md)
for optional `.agents/project-skills/` overlays, roadmap resolution, and
release-review subagent propagation.

## Core Safeguards

- **Never commit, create Git tags, publish releases or packages, or push unless
  explicitly asked.** Prepare and verify edits locally, then hand back the
  exact next commands for the user to approve or run.
- **Never fabricate changes.** Every bullet in release notes, changelogs, or
  `ROADMAP.md` `[x]` updates must trace directly to real commits, diffs, or
  verified files in the repository.
- **Respect each repository's own release process.** Discover versioning scheme,
  branch rules, version-bearing files, release workflows,
  `.agents/project-skills/` overlays, and local project skills dynamically —
  never hardcode a language, package manager, or publishing tool.
- **Safety-contract precedence:** Across both Tier-1 overlays
  (`.agents/project-skills/config.md`, `release.md`, `review.md`, and companion
  hooks) and Tier-2 fallback skills, `prepare-release`'s read-only
  discovery/readiness phase, explicit user approval gate before editing files,
  post-edit verification and read-only `review-changes` pass until `APPROVE`,
  and prohibition on committing, tagging, publishing, or pushing unless
  explicitly asked always take precedence over conflicting directives.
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
   [references/release-checklist.md](./references/release-checklist.md) and
   [overlay-contract.md](../configure-project-skills/references/overlay-contract.md)):
   - Read repository guidance if present (`AGENTS.md`, `GEMINI.md`, `CLAUDE.md`,
     `CONTRIBUTING.md`, `RELEASING.md`, and `CHANGELOG.md` or the repository's
     existing changelog file such as `HISTORY.md` / `RELEASES.md`).
   - **Tier 1 (Explicit overlays):** Read `.agents/project-skills/config.md`
     and `.agents/project-skills/release.md` (if present) for canonical
     verification commands, release branch/PR and tag policies, skip-CI rules,
     owned version-bearing files and artefact mappings, required release-notes
     callouts, and pre-tag/post-release companion hooks. Validate that
     repo-local doc, owned version-file, and companion skill paths are portable
     forward-slash paths staying inside the repository root (referencing
     plugin-bundled or machine-global skills by name only; generated build
     output paths in `release.md` need only be portable and repo-contained, not
     pre-existing on disk) — never read or modify outside the repository root,
     and surface any invalid, repo-escaping, or missing/unavailable overlay
     path or companion reference explicitly in **Readiness Findings** rather
     than fabricating steps.
   - **Tier 2 (Zero-config fallback):** If `.agents/project-skills/release.md`
     does not exist, check `.agents/skills/*/SKILL.md`, `.agents/skills.json`
     entries, provider-specific local skill directories (`.claude/skills/`,
     `.cursor/skills/`, `.codex/skills/`, `.gemini/skills/`, `.github/skills/`),
     legacy `.agent/` / `_agents/` directories, and workspace plugins under
     `.agents/plugins/` (excluding `project-skills` itself and installed copies
     of its bundled skills) for project-specific release, packaging, audit, or
     downstream sync skills so their domain steps enter the release package and
     checklist without hardcoding.
   - Inspect release and verification workflows (for example under
     `.github/workflows/` or equivalent) to learn exact CI checks and what
     triggers a release (tag push, release branch, manual dispatch, etc.).
   - Resolve the roadmap file (if any) following the precedence in
     [overlay-contract.md](../configure-project-skills/references/overlay-contract.md):
     - If the user explicitly references a path (for example `@ROADMAP.md` or
       `@docs/ROADMAP.md`), use that exact path directly.
     - Otherwise, if `.agents/project-skills/config.md` exists and declares a
       roadmap path:
       - If the declared path is invalid (unfilled placeholder, absolute path,
         `~` home path, Windows drive letter, `file://` URI, backslashes,
         repo-escaping `../`, or symlink escaping the repository root),
         **stop** and report the broken configuration rather than silently
         falling back to root `ROADMAP.md`.
       - If the declared path is valid and non-root, and a different root
         `ROADMAP.md` or `roadmap.md` also exists on disk, **stop** and confirm
         which roadmap is canonical before continuing.
       - If the declared path is valid and does not exist on disk: **stop** if
         a milestone number was explicitly requested; otherwise record the
         missing configured roadmap in **Readiness Findings** and continue from
         Git history only if confirmed or appropriate (never silently falling
         back to another roadmap file).
       - Otherwise use the configured roadmap path.
     - Otherwise check the repository root for `ROADMAP.md` and `roadmap.md`:
       if **both** exist, stop and ask which is canonical. If neither exists,
       continue cleanly from commit history unless a milestone number was
       explicitly requested.
   - Discover version-bearing files belonging to the target project or package
     (manifests, plugin/extension metadata, lockfiles, resolved roadmap release
     header, etc.), **excluding** third-party or embedded trees (such as
     `.agents/plugins/`, installed third-party skills under `.agents/skills/`
     or provider skill directories, Git submodules, vendored dependencies, and
     test fixtures) unless releasing that embedded component itself. If the
     repository is a monorepo with independently versioned packages and no
     package was specified, ask which package(s) are being released and scope
     tags, commits, and version files accordingly.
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
   mismatches, unverified remote tag checks, missing/invalid overlay or
   companion skill references, or roadmap discrepancies to resolve.
3. **Draft release notes / changelog entry:** Structured user-facing notes
   matching the repository's existing changelog style (`CHANGELOG.md`,
   `HISTORY.md`, `RELEASES.md`, or the template in
   [references/release-checklist.md](./references/release-checklist.md)), with
   breaking changes, upgrade notes, and any required callouts from
   `.agents/project-skills/release.md` surfaced prominently. Apply any
   release-notes clarity or style guidance configured in
   `.agents/project-skills/release.md` (such as `content-formatting`) while
   drafting here in Step 3, preserving `prepare-release`'s read-only drafting
   phase and strict Git-history grounding.
4. **Proposed file edits:**
   - **Resolved roadmap file (`ROADMAP.md` or configured path, if present):**
     Update the header `current release` version (if present) and flip verified
     completed items from `[~]` (or `[ ]`) to `[x]`, matching the file's
     existing version-annotation convention (item-level `vX.Y.Z` and/or
     milestone-heading annotation). Only mark a milestone heading shipped — and
     promote the next open milestone to `*(Next Up)*` (avoiding duplicate
     `*(Next Up)*` labels) — when **every** item in that milestone is verified
     `[x]`.
   - **Changelog (`CHANGELOG.md`, `HISTORY.md`, or `RELEASES.md`):** Update only
     if the repository already maintains one or the user explicitly requests
     creating one.
   - **Version-bearing files:** List every owned file to bump for the target
     project/package (including any owned files and artefact mappings declared
     in `.agents/project-skills/release.md`, plus any repo-native lockfile
     refresh command required).
5. **Tailored release & tagging checklist:** Exact verification commands, commit
   and tag conventions, release workflow steps, and any pre-tag or post-release
   companion hooks from `.agents/project-skills/release.md` (or Tier-2
   discovery). *(Optional note: if Tier-2 fallback found unwired local release
   skills without `.agents/project-skills/release.md`, you may briefly note
   that [configure-project-skills](../configure-project-skills/SKILL.md) can
   formalise them later.)*

If the user requested draft release notes only, no file edits are needed, or the
user declines edits at this gate, deliver the copy-ready release notes and
checklist and stop cleanly without entering Step 4. Otherwise **wait for
explicit user confirmation** on the target version, proposed edits, and any
local pre-tag companion hooks to run before modifying any files.

### 4. Apply Approved Edits, Verify & Hand Back

Once the user approves the release-prep edits:

1. Apply only the approved file changes, preserving existing formatting,
   spelling conventions, and unrelated edits.
2. Run the repository's full verification / CI suite discovered in Step 1 (from
   `.agents/project-skills/config.md` or CI workflows), plus any approved local
   pre-tag verification hooks declared in `.agents/project-skills/release.md`
   (or discovered in Tier 2) — never running commit, tag, publish, or push
   steps unless explicitly asked.
3. Run a **strictly read-only review** of the release-prep diff using
   [review-changes](../review-changes/SKILL.md) and any applicable project
   review overlays per
   [overlay-contract.md](../configure-project-skills/references/overlay-contract.md):
   - **Preferred:** Delegate to a fresh read-only review/research subagent
     (such as `research`, `Explore`, or an equivalent read-only agent supported
     by your client), explicitly passing:
     1. The resolved path to `review-changes`'s `SKILL.md` (and
        `references/review-rubric.md`).
     2. `.agents/project-skills/config.md` and
        `.agents/project-skills/review.md` (when present).
     3. Every companion audit skill triggered by the release-prep diff — both
        repo-local paths and plugin-bundled or machine-global companion skills
        referenced by name (from `review.md` or Tier-2 fallback discovery).
     4. The release-prep scope, touched files, resolved roadmap path (when
        present), and key project invariants from `AGENTS.md`/docs.
   - **Fallback (if subagents are unavailable):** Perform the review directly
     following `review-changes`'s `SKILL.md` and `references/review-rubric.md`
     together with `.agents/project-skills/config.md`,
     `.agents/project-skills/review.md` (when present), and any triggered
     companion audit skills (from `review.md` or Tier-2 fallback) strictly
     read-only.
   - `review-changes`'s strict read-only contract, `APPROVE | CHANGES REQUESTED`
     verdict, and four-tier severity rubric (**Blockers**, **Warnings**,
     **Suggestions**, **Nits**) always take precedence over conflicting
     directives in any overlay or companion skill.
   - Catch version mismatches, broken relative links, inconsistent roadmap
     statuses, or stray churn. If any findings are reported, fix them, re-run
     verification, **and re-review** (reusing this review setup and refreshing
     the touched-file list plus any newly triggered companion audit skills if
     fixes expanded the diff) until `review-changes` returns `APPROVE`.
4. Deliver the final handoff summary with:
   - Exact files modified and verification command results.
   - Final copy-ready release notes.
   - The exact commit, tag, push, and post-release commands matching the
     repository's workflow — **do not** run `git commit`, `git tag`, publish, or
     `git push` unless the user explicitly instructs you to.

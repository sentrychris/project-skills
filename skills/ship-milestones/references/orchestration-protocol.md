# Multi-Milestone Orchestration Protocol

Reference guide for [ship-milestones](../SKILL.md). Defines milestone-queue
parsing, pre-flight templates, provider-agnostic CI discovery, baseline commit
and version tracking, circuit-breaker rules, thin-context subagent delegation,
and batch reporting formats.

## 1. Milestone Queue Parsing & Validation

Accept ordered milestone specifications in any of these forms:

- **Single milestone:** `28` → `[28]` (common when resuming the final milestone
  of a batch).
- **Inclusive range:** `25-28` → `[25, 26, 27, 28]` (also accept en-dash
  `25–28` or `25..28`).
- **Explicit list:** `25, 26, 28` or `25 26 28` → `[25, 26, 28]`.
- **Combined:** `25-26, 28` → `[25, 26, 28]`.

Validation rules enforced during Step 1 (Pre-Flight):

1. **Require positive integer milestone numbers:** Reject non-positive,
   fractional, or non-numeric tokens (such as `0`, `-1`, `25.5`, or malformed
   ranges) before starting.
2. **Preserve user order** unless a range is descending (for example `28-25`),
   which must be rejected and clarified before starting.
3. **Reject duplicates** (for example `25-27, 26`) rather than running a
   milestone twice; ask the user to confirm the deduplicated queue.
4. **Require every milestone to exist and be open:** Inspect the resolved
   roadmap per
   [roadmap-contract.md](../../plan-roadmap-milestone/references/roadmap-contract.md).
   - If any milestone heading is missing, list available numbered milestones
     and stop.
   - If every item in a requested milestone is already `[x]` (shipped), stop
     and report which milestones are already shipped vs still open so the user
     can confirm the remaining queue (supporting clean resumption after an
     earlier partial batch).
5. **Sequential strictness:** Never start planning or editing Milestone `N+1`
   until Milestone `N` has passed full verification, read-only review,
   `prepare-release`, push, green CI (when CI watch is active), and confirmed
   post-CI tagging (if tagging is enabled).

## 2. Pre-Flight Flight Plan Template

Present this concise summary at the end of Step 1 before editing any files:

```markdown
## Pre-Flight Flight Plan — `ship-milestones`

- **Roadmap:** `<resolved roadmap path>`
- **Milestone queue:** `<N1 → N2 → ...>` (`<count>` open milestones verified)
- **Target package(s):** `<single package / repo root | monorepo package(s) locked>`
- **Branch & remote:** `<branch>` → `<remote>/<branch>` (`<protected/default/release branch warning if applicable, else non-protected integration branch>`; `<local-only if no-push confirmed>`)
- **Working tree & history:** Clean (`git status --short` empty); full Git history verified; remote `<non-diverged | new branch | local-only>`
- **Overlays & companion skills loaded:** `<list of .agents/project-skills/*.md and Tier-2 skills, or "None (defaults)">`
- **Commit, push & tag policy:**
  - Implementation commit + release-prep commit per milestone on `<branch>` (`<note skip-CI sequencing if release.md mandates [skip ci]>`)
  - Push `<branch>` to `<remote>` after each milestone (`<or "Disabled (local-only run requested)">`)
  - Tags & external publishes: `<Disabled (default) | Enabled — tag format <pattern>, created and pushed ONLY after branch CI is green; tag-triggered release workflows noted if present>`
  - Post-release / deploy / sync companion hooks: `<Deferred to Suggested Human Next Steps (default) | explicitly approved hooks>`
- **Release baseline & version tracking:** Initial baseline `<tag / ref / full history>` (starting version `<vX.Y.Z or unreleased>`) → subsequent untagged milestones scoped from prior milestone's `final_green_sha` and incremented from `prev_version` in owned version files
- **CI watch & fix loop:**
  - Watch command: `<verified command | "Disabled (no CI workflows discovered)" | "Disabled (no CI workflows trigger on pushes to <branch>)" | "Disabled (user opted out)" | "Disabled (local-only run requested)">`
  - Failed-log command: `<verified command or "N/A">`
  - Live probe result: `<OK (authenticated & reachable) | N/A>`
  - Max CI fix attempts per milestone: `<3 (default) or user-configured N>`
- **Mandatory quality loops (never skipped):** Per-phase `review-changes` subagent loops until `APPROVE`, final holistic milestone review, `prepare-release` diff review, and CI-fix diff review.
- **Hard-stop circuit breakers:** Missing credentials/permissions, unexpected dirty tree or branch drift, destructive/irreversible migrations, unresolvable requirement conflicts, missing expected CI trigger, or CI failing after `<N>` fix attempts.
- **Pre-flight anomalies / findings:** `<None, or any branch mismatch, missing/invalid overlay paths, version-ahead-of-tag baseline note, monorepo package question, or non-triggering CI workflows>`

Confirm this Flight Plan to begin sequential execution.
```

Skip waiting at this gate **only** when all three conditions hold:
1. The user's invocation prompt explicitly pre-authorised all required batch
   parameters (milestone queue, target branch, commit/push/tag policy, and
   auto-approval of mid-run plan and release-prep gates).
2. Pre-flight found **zero** blockers or anomalies (no dirty tree, no
   missing/already-shipped milestones, no branch mismatch, no unspecified
   remote when multiple remotes exist, no behind/diverged remote branch, no
   broken/missing overlay or companion references, no version-ahead-of-tag
   baseline ambiguity, no unresolved monorepo package scope, no
   missing/non-triggering CI workflows without explicit CI-watch opt-out, and
   no unacknowledged tag-triggered publish side effects).
3. If targeting a protected, default, or release branch, the invocation prompt
   explicitly named that branch **and** explicitly acknowledged targeting a
   protected/default/release branch (otherwise always pause at the gate).

## 3. Provider-Agnostic CI Discovery & Watch Protocol

Never hardcode a single CI platform or CLI. Discover CI tooling in this strict
precedence order during Step 1 (Pre-Flight):

| Priority | Signal | Discovery & Live Read-Only Probe |
|---|---|---|
| 1 | `.agents/project-skills/config.md` (`CI Watch & Status Commands`) | Validate commands contain no unfilled starter template prompts (such as `<read-only CI watch command>` or `<read-only CI failed-log command>`, while permitting genuine runtime parameter tokens such as `<sha>`, `<run-id>`, `<branch>` per [overlay-contract.md](../../configure-project-skills/references/overlay-contract.md)) and stay strictly read-only. **Fail fast in Pre-Flight** if a configured command is invalid, mutating, or unreachable. |
| 2 | `.github/workflows/*.yml` / `*.yaml` | Inspect workflow triggers (`on.push.branches`, `branches-ignore`, `on.push.tags`, etc.) for `<branch>` (and tags when tagging is enabled). Whenever push-triggered branch workflows or enabled tag-triggered workflows apply, probe `gh auth status` and a read-only run listing (`gh run list --branch <branch> --limit 1`). Use `gh run list --commit <sha>` / `gh run watch <run-id> --exit-status` to wait and `gh run view <run-id> --log-failed` to inspect failures. |
| 3 | `.gitlab-ci.yml` | Inspect pipeline branch and tag rules for `<branch>` (and tags when tagging is enabled). Whenever branch or enabled tag pipelines apply, probe `glab auth status` and `glab ci status` (read-only). Wait on the pipeline for `<sha>` and inspect failed job traces with `glab ci trace`. |
| 4 | Other CI configs (`.circleci/`, `.buildkite/`, `azure-pipelines.yml`, `bitbucket-pipelines.yml`, etc.) | Check whether the repository documents a read-only CI status/log CLI in `AGENTS.md` or `.agents/project-skills/config.md` and probe it live; fail fast if applicable branch or enabled tag CI exists but no read-only watcher is available. |
| 5 | No CI workflow files present (or none trigger on pushes to `<branch>`) | Record `Disabled (no CI workflows discovered)` or `Disabled (no CI workflows trigger on pushes to <branch>)` explicitly in the Flight Plan and require confirmation rather than silently pretending CI passed. |

### CI Watch & Fix Invariants

- **Match the exact pushed commit SHA:** Confirm every watched workflow run or
  pipeline belongs to the pushed `HEAD` commit SHA, allowing a brief startup
  window after `git push` for CI registration. If push-triggered workflows
  were expected for `<branch>` and **zero** runs register after the startup
  window, **trip the circuit breaker** (misconfigured trigger, invalid workflow
  YAML, or disabled CI) — never treat zero runs as green.
- **Wait for every triggered workflow:** Do not advance if one workflow passed
  while a sibling workflow triggered by the same commit is still running or
  ended non-green.
- **Treat all non-passing conclusions as non-green:** Handle `failure`,
  `cancelled`, `timed_out`, `action_required`, `startup_failure`, `stale`, and
  provider equivalents as non-green rather than assuming only `failure` fails.
- **Prevent `[skip ci]` from masking milestone code:** Never include `[skip ci]`
  or `[ci skip]` in `release_sha` while `impl_sha` is still unverified on CI.
  If `.agents/project-skills/release.md` mandates `[skip ci]` on release-prep
  commits, push and verify `impl_sha` through the branch CI watch/fix loop
  first, then commit and push `release_sha` — exempting that verified
  `[skip ci]` `release_sha` from the post-push branch CI wait / zero-run
  circuit breaker once `impl_sha` is green and `release_sha` passes full local
  verification + read-only `review-changes` `APPROVE` (recording
  `final_green_sha = release_sha` alongside `impl_sha`'s passing CI run
  reference). Omit `[skip ci]` when tagging is also enabled and `[skip ci]`
  would suppress tag-triggered workflows (or flag the conflict in the Flight
  Plan).
- **Bounded retries:** Default to a maximum of **3** remote CI fix attempts per
  milestone (configurable in the invocation prompt or Flight Plan). Local
  `review-changes` fix/re-review iterations before pushing a CI fix do **not**
  consume an extra remote CI retry attempt.
- **No history rewrites:** Every CI fix must be a fresh forward commit on the
  confirmed branch — never `git commit --amend`, `git rebase`, or
  `git push --force`.
- **Mandatory read-only review on CI fixes:** Before pushing any CI fix commit,
  run local verification plus a strictly read-only
  [review-changes](../../review-changes/SKILL.md) pass (propagating all four
  subagent items from
  [overlay-contract.md](../../configure-project-skills/references/overlay-contract.md))
  and re-review any review fixes until `APPROVE`.
- **Distinguish code bugs from infra/auth failures:** If CI logs or conclusions
  show missing repository secrets, expired tokens, manual approval gates
  (`action_required`), runner quota exhaustion, or third-party outages
  unfixable via repository edits, trip the circuit breaker immediately rather
  than wasting retries.

## 4. Release-Baseline & Version-Chain Tracking Across Sequential Milestones

[prepare-release](../../prepare-release/SKILL.md) normally diffs from the
latest reachable Git tag (`git tag --merged HEAD`) and computes the next
version from that baseline. When chaining multiple milestones on an integration
branch (such as `develop`) **without** creating a tag after each milestone,
track both the commit baseline (`prev_final_sha`) and the current bumped
version (`prev_version`) explicitly:

1. **Milestone `N1` (first in queue):** Use the Flight Plan baseline (user
   `base` ref if supplied, else latest reachable release tag per
   [release-checklist.md](../../prepare-release/references/release-checklist.md),
   else full `HEAD` history on an untagged first release). If Pre-Flight found
   owned version files or the changelog already ahead of the latest reachable
   Git tag without a user-supplied base ref, require confirmation of the
   baseline SHA and starting version in the Flight Plan before starting.
2. **Milestone `N_k` (`k > 1`, untagged mode):**
   - Pass `N_{k-1}`'s `final_green_sha` (the last green commit pushed for
     `N_{k-1}`, including any `N_{k-1}` CI-fix commit) as the explicit baseline
     ref so `git log --oneline <prev-final-sha>..HEAD` and
     `git diff --stat <prev-final-sha>..HEAD` capture strictly Milestone
     `N_k`'s changes.
   - Compute Milestone `N_k`'s next version bump from `prev_version` in the
     owned version-bearing files (not from the older pre-batch Git tag),
     expecting owned version files to be ahead of the latest reachable tag so
     versions and changelog headings advance monotonically without collisions.
3. **Milestone `N_k` (`k > 1`, tagged mode — only when explicitly confirmed):**
   Because tagging happens strictly **after** branch CI passes on
   `final_green_sha`, `N_{k-1}`'s created tag always points directly at
   `N_{k-1}`'s `final_green_sha`. Use that tag as the baseline ref for `N_k`,
   and verify each new tag is absent locally and remotely before creating it.
4. **Always commit implementation before `prepare-release`:** Committing
   Milestone `N`'s verified implementation (`impl_sha`) before invoking
   `prepare-release` keeps the working tree clean and grounds every
   changelog/release-note bullet in real commits.

## 5. Thin-Context Subagent Delegation & Review Propagation

Long sequential batches (3+ milestones) can degrade in quality if every file
read, edit, and diff review accumulates in a single context window.

- **Review subagents (required when supported):** For every phase review, final
  holistic milestone review, `prepare-release` diff review, and CI-fix diff
  review, delegate [review-changes](../../review-changes/SKILL.md) to a fresh
  read-only review/research subagent (such as `research`, `Explore`, or client
  equivalent), explicitly passing all four required items from
  [overlay-contract.md](../../configure-project-skills/references/overlay-contract.md):
  1. Resolved path to `review-changes/SKILL.md` and
     `review-changes/references/review-rubric.md`.
  2. `.agents/project-skills/config.md` and `.agents/project-skills/review.md`
     (when present).
  3. Every companion audit skill triggered by the reviewed diff (repo-local
     paths and plugin-bundled or machine-global skills by name).
  4. Review scope, touched files, resolved roadmap path, and key invariants
     from `AGENTS.md`/docs.
- **Milestone worker delegation (optional when supported):** Where the client
  supports fresh worker subagents with write access, the orchestrator may keep
  its own context thin by tracking only the Flight Plan, milestone queue,
  commit SHAs, versions, CI status, and Decision Log while delegating
  individual milestone implementation phases to fresh workers. Enforce these
  boundaries on every write-enabled worker:
  - Workers must **never** run `git commit`, `git push`, `git tag`, or publish
    commands directly — the orchestrator owns all Git mutations after
    verifying diffs, local checks, and read-only review `APPROVE` verdicts.
  - Reviews must still run in separate strictly read-only `review-changes`
    subagents (never self-approved by the implementing worker).
  - Workers must return every autonomous default chosen and any
    circuit-breaker condition encountered so the orchestrator records all
    decisions in the **Autonomous Decision Log** and enforces hard stops.
- **In-context fallback:** When subagents are unavailable, execute directly in
  context while strictly preserving read-only review passes before fixes and
  keeping per-milestone checkpoint summaries concise.

## 6. Hard-Stop Circuit Breakers

Stop immediately — without starting the next milestone — whenever any of these
conditions occurs:

1. **Credentials, auth, or permissions blocked:** Push rejected, CI CLI
   authentication expired/missing, manual CI approval gate (`action_required`),
   or required secrets unavailable.
2. **Unexpected dirty working tree or branch drift:** Unrelated uncommitted
   files appear, the active branch no longer matches the confirmed target
   branch, or the remote branch diverged.
3. **Destructive or irreversible action with no safe default:** Irreversible
   data/schema migration, breaking public contract ambiguity, deletion of user
   data, or security-boundary weakening that requires a human product decision.
4. **Genuine requirement conflict:** Roadmap items contradict repository
   invariants, architecture docs, or each other with no safe default.
5. **CI trigger missing, retry cap exhausted, or external infra outage:**
   Expected push-triggered workflows fail to register, CI still fails after
   the confirmed max retry attempts (default `3`), or CI logs indicate an
   external service/runner outage rather than a repository bug.
6. **Tag collision, unverified remote tag, or failed tag workflow (when tagging
   enabled):** Target tag already exists locally or remotely, remote tag
   verification fails, or a tag-triggered release workflow fails after pushing
   an immutable tag.

## 7. Report Templates

### Autonomous Decision Log & Consolidated Batch Summary

Emit this report when all requested milestones complete cleanly:

```markdown
## Batch Delivery Complete — `ship-milestones`

- **Roadmap:** `<resolved roadmap path>`
- **Branch & remote:** `<branch>` → `<remote>/<branch>`
- **Milestones delivered:** `<N1, N2, ...>`
- **Tags created:** `<None | list of tags>`

### Milestone Summary

| Milestone | Version | Impl Commit | Release Commit | CI Fix Commits | Final CI Status |
|---|---|---|---|---|---|
| `## <N1>. <Title>` | `<vX.Y.Z or N/A>` | `<sha>` | `<sha>` | `<None or shas>` | `<PASS + run link/id>` |

### Autonomous Decision Log

| Milestone | Stage | Ambiguity / Choice | Default Chosen | Alternatives Considered | Rationale |
|---|---|---|---|---|---|
| `M<N>` | `<Plan / Release / CI>` | `<question that would have been asked>` | `<chosen default>` | `<other viable option(s)>` | `<why default is safest/most idiomatic>` |

*(Write `None — no non-trivial defaults required.` if every requirement was unambiguous.)*

### Review & Verification Summary
- Per-phase and holistic `review-changes` loops: `<summary of findings resolved and APPROVE verdicts>`
- Full verification commands run: `<commands and pass status>`

### Suggested Human Next Steps
- `<e.g. Review the Decision Log above, open a PR from <branch> to <release-branch>, cut final release tags, or run deferred post-release/deploy/sync hooks from release.md when ready>`
```

### Resumable Checkpoint Report (On Circuit-Breaker Halt)

Emit this stage-aware report whenever a hard-stop circuit breaker halts the
batch early. Never discard or stash partial working-tree edits on halt.

```markdown
## Batch Delivery Halted — Resumable Checkpoint

- **Stopped at:** Milestone `## <N>. <Title>` — Stage: `<Pre-Flight | Plan | Phase K | Release Prep | Push | CI Watch (Attempt X/Y) | Tagging>`
- **Circuit breaker triggered:** `<exact breaker category>`
- **Root cause & evidence:** `<concise explanation with exact error message, failing command, or CI run URL/log excerpt>`

### Completed Milestones
- `<None, or bullet list of completed milestones with version, final_green_sha, tag (if any), and CI status>`

### Current Repository State
- **Branch:** `<branch>` (`HEAD`: `<sha>`)
- **Working tree:** `<Clean | exact uncommitted files from git status --short (preserved untouched)>`
- **Committed work on Milestone `<N>`:** `<None | impl_sha=<sha> | impl_sha=<sha>, release_sha=<sha>>`
- **Last completed milestone baseline:** `prev_final_sha=<sha or initial baseline>`, `prev_version=<vX.Y.Z or initial>`

### Remaining Queue (Stage-Aware)
- **If halted in Pre-Flight, Plan, or Phase K (before `impl_sha` committed):** `<N, N+1, ...>`
- **If halted in Release Prep, Push, CI Watch, or Tagging (after `impl_sha` or `release_sha` committed):** Finish Milestone `<N>` manually first, then remaining batch queue is `<N+1, ... or "None (Milestone N was the last milestone)">`

### Autonomous Decision Log (So Far)
- `<decisions made prior to halt, or "None.">`

### How to Resume (Pick the Matching Stage)
- **Halted in Pre-Flight / Plan / Phase K:**
  1. Resolve the blocker and clean or commit any partial working-tree edits on `<branch>`.
  2. Resume with `/ship-milestones <N, N+1, ...>` (passing baseline `<prev_final_sha>` if continuing an untagged batch).
- **Halted in Push / CI Watch before `release_sha` committed (under `[skip ci]` split-push flow, when `Committed work on Milestone <N>` shows only `impl_sha`):**
  1. Resolve the push or CI failure on `<branch>` until `impl_sha` is green, then run `/prepare-release <N>` (from `<prev_final_sha>`), commit, push `<branch>`, and complete any confirmed tag step.
  2. If more milestones remain, resume with `/ship-milestones <N+1, ...>` passing Milestone `<N>`'s final green commit SHA as the baseline ref.
- **Halted in Release Prep (after `impl_sha` committed):**
  1. Resolve the blocker, run `/prepare-release <N>` (from `<prev_final_sha>`), commit, push `<branch>`, and confirm green CI (plus tag if enabled).
  2. If more milestones remain, resume with `/ship-milestones <N+1, ...>` passing Milestone `<N>`'s final green commit SHA as the baseline ref.
- **Halted in Push / CI Watch / Tagging (after `release_sha` committed):**
  1. Resolve the push, CI failure, or tag workflow issue on `<branch>` until CI is green on Milestone `<N>`.
  2. If more milestones remain, resume with `/ship-milestones <N+1, ...>` passing Milestone `<N>`'s final green commit SHA as the baseline ref.
```

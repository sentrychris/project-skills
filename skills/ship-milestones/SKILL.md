---
name: ship-milestones
description: >-
  Explicit-invocation orchestrator that delivers a user-specified sequence or
  range of numbered ROADMAP.md milestones end to end by composing
  plan-roadmap-milestone, review-changes, and prepare-release with commit,
  push, provider-agnostic CI watch/fix loops, an Autonomous Decision Log, and
  hard-stop circuit breakers. ONLY use when the user explicitly invokes
  `/ship-milestones <range-or-list>` (or plugin-namespaced equivalents such as
  `/project-skills:ship-milestones <range-or-list>`) or explicitly requests
  unattended sequential delivery of multiple milestones. Never auto-trigger
  for normal single-milestone planning or standalone release preparation.
---

# Ship Sequential Roadmap Milestones

Deliver a user-specified ordered sequence of numbered milestones from a
project's `ROADMAP.md` end to end — planning, building, reviewing, preparing
release metadata, committing, pushing to a confirmed branch, and watching CI
until green before advancing to the next milestone.

Read [references/orchestration-protocol.md](./references/orchestration-protocol.md)
for milestone-queue parsing, the Pre-Flight Flight Plan template,
provider-agnostic CI discovery, baseline commit and version tracking,
circuit-breaker criteria, thin-context subagent delegation, and Decision Log /
Resumable Checkpoint templates.

Also consult:
- [overlay-contract.md](../configure-project-skills/references/overlay-contract.md)
  for roadmap resolution, `.agents/project-skills/` overlays, subagent
  propagation, and safety-contract precedence.
- [roadmap-contract.md](../plan-roadmap-milestone/references/roadmap-contract.md)
  for expected `ROADMAP.md` structure.
- Composed core skills:
  [plan-roadmap-milestone](../plan-roadmap-milestone/SKILL.md),
  [review-changes](../review-changes/SKILL.md), and
  [prepare-release](../prepare-release/SKILL.md).

## Core Safeguards & Contract Precedence

- **Strict explicit invocation only.** Never activate this skill automatically
  for regular `/plan-roadmap-milestone`, `/prepare-release`, or single-feature
  requests. Standalone `plan-roadmap-milestone`, `review-changes`, and
  `prepare-release` keep their approval-gated, read-only, and
  no-unasked-commit/tag/push defaults unchanged.
- **Single read-only pre-flight gate before any edits.** Always complete
  Step 1 read-only before touching repository files. Present the **Flight Plan**
  and wait for one upfront confirmation — skippable **only** when all three
  conditions hold:
  1. The user's invocation prompt explicitly pre-authorised all required batch
     parameters (milestone queue, target branch, commit/push/tag policy, and
     auto-approval of mid-run plan and release-prep gates).
  2. Pre-flight found **zero** blockers or anomalies (clean working tree, valid
     open milestones, matching target branch, unambiguous target remote when
     multiple remotes exist, reachable non-diverged remote branch, valid
     overlay/companion references, unambiguous release baseline and package
     scope, reachable branch- or tag-triggered CI watcher unless CI watch was
     explicitly opted out, and no unacknowledged tag-triggered publish side
     effects).
  3. If targeting a protected, default, or release branch, the invocation
     prompt explicitly named that branch **and** explicitly acknowledged
     targeting a protected/default/release branch.
- **Protected default/release branch guard.** If the target branch is the
  repository's default or release branch (`main`, `master`, the remote default
  from `git symbolic-ref --short refs/remotes/<remote>/HEAD` after stripping
  the `<remote>/` prefix, or the default / release branch declared in
  `.agents/project-skills/config.md` or `release.md`), warn prominently and
  require explicit confirmation naming and acknowledging that branch before
  writing code or pushing. Never force-push (`git push --force`) or rewrite
  pushed history (`git commit --amend`, `git rebase`, or moving/deleting a
  pushed Git tag).
- **Zero skipped quality loops.** Pre-authorising mid-run plan and release-prep
  approval gates **never** waives:
  1. Per-phase verification and strictly read-only `review-changes`
     review/fix/re-review loops until `APPROVE` during `plan-roadmap-milestone`.
  2. The final holistic read-only `review-changes` review and full verification
     suite at the end of every milestone.
  3. `prepare-release`'s post-edit verification and strictly read-only
     `review-changes` pass until `APPROVE`.
  4. Local verification and a strictly read-only `review-changes` pass until
     `APPROVE` on every CI-fix commit before pushing again.
- **No unconfirmed tags, external publishes, or post-release hooks.** Default
  to committing and pushing branch commits only (**no Git tags, no external
  package or GitHub Releases**). Create or push tags only when explicitly
  confirmed in the Flight Plan — and only **after** branch CI is green on
  `final_green_sha`. Post-release, deployment, publishing, and external
  downstream sync companion hooks from `.agents/project-skills/release.md` (or
  Tier-2 skills) are **never** auto-executed unless explicitly approved in the
  Flight Plan; list them under **Suggested Human Next Steps** instead.
- **Overlays are declarative only.** `.agents/project-skills/*.md` overlays may
  declare integration-branch names, verification commands, or read-only CI
  watch/log commands, but can **never** auto-enable `ship-milestones`, skip
  pre-flight, bypass protected-branch confirmation, weaken review loops, or
  disable hard-stop circuit breakers.
- **Hard-stop circuit breakers always halt cleanly.** Never guess through
  missing credentials, unrelated dirty files, destructive/irreversible
  migrations, unresolvable requirement conflicts, or exhausted CI retries.
  Stop immediately and emit the stage-aware **Resumable Checkpoint Report**.

## Procedure

### 1. Read-Only Pre-Flight & Single Confirmation Gate (No Edits Yet)

Perform every check below strictly **read-only**:

1. **Parse and validate the milestone queue** (see
   [references/orchestration-protocol.md](./references/orchestration-protocol.md)):
   - Extract the ordered milestone list, range, or single milestone from the
     user's prompt (for example `25-28` → `[25, 26, 27, 28]`, `25, 26, 28`, or
     `28` when resuming a final milestone).
   - If no milestones were provided, list open numbered milestones from the
     resolved roadmap and stop.
   - Reject invalid, non-positive, non-integer, or descending tokens/ranges
     (such as `0`, `-1`, `25.5`, `28-25`) and flag duplicate numbers before
     continuing.
2. **Resolve and validate the roadmap:**
   - Resolve the canonical roadmap path following
     [overlay-contract.md](../configure-project-skills/references/overlay-contract.md)
     (explicit `@<path>`, else `.agents/project-skills/config.md`, else root
     `ROADMAP.md` / `roadmap.md`). Stop on invalid, repo-escaping, conflicting,
     or missing roadmap paths.
   - Verify the roadmap conforms to
     [roadmap-contract.md](../plan-roadmap-milestone/references/roadmap-contract.md)
     (if not, stop and offer [init-roadmap](../init-roadmap/SKILL.md)).
   - Confirm every requested milestone exists and has open items (`[ ]` or
     `[~]`). If any requested milestone is missing or already fully shipped
     (`[x]`), report the exact status and stop so the user can adjust the queue
     (or resume from the next open milestone).
3. **Inspect Git state, remote reachability, and branch safety:**
   - Confirm the workspace is inside a Git repository with a valid `HEAD`
     (`git rev-parse --verify HEAD`), a named active branch
     (`git branch --show-current` non-empty — stop on detached `HEAD`), and a
     non-shallow history (`git rev-parse --is-shallow-repository` must be
     `false`, so `prepare-release` never drafts from truncated history).
   - Confirm the working tree is clean (`git status --short` empty). If
     unrelated uncommitted changes exist, **stop immediately** — never stash,
     discard, or absorb them.
   - Resolve the target branch (user-specified branch, else optional
     `Integration branch` in `.agents/project-skills/config.md`, else the
     active branch). Never run `git checkout` during read-only Pre-Flight; if
     the active branch does not match the intended target branch, verify
     whether the target branch exists locally/remotely and record the mismatch
     as a pre-flight anomaly requiring Flight Plan confirmation before
     switching.
   - Unless the user explicitly requested a local-only (no-push) run:
     - Check `git remote`. Fail fast if zero remotes are configured or if a
       user-specified remote does not exist; if multiple remotes exist and none
       was specified, confirm which remote to use in the Flight Plan.
     - Probe the confirmed remote strictly read-only via
       `git ls-remote --heads <remote> "refs/heads/<branch>"`. Fail fast if the
       remote is unreachable or auth fails. When `<remote>/<branch>` already
       exists and the target branch is checked out, verify `<remote-sha>` is an
       ancestor of local `HEAD` (`git merge-base --is-ancestor <remote-sha>
       HEAD`, or fail fast if `<remote-sha>` is missing locally or diverged,
       since force-push and history rewrites are forbidden).
   - Check whether the target branch is protected or is the repository's
     default/release branch (`main`, `master`,
     `git symbolic-ref --short refs/remotes/<remote>/HEAD` when available,
     stripping the `<remote>/` prefix, or the default/release branch in
     `.agents/project-skills/config.md` or `release.md`); flag prominently and
     require explicit confirmation naming and acknowledging that branch.
4. **Discover overlays, companion skills, package scope, and release baseline:**
   - Read repository docs (`AGENTS.md`, `GEMINI.md`, `CLAUDE.md`,
     `CONTRIBUTING.md`, `RELEASING.md`) and Tier-1 overlays
     (`.agents/project-skills/{config,plan,review,release}.md` when present),
     or Tier-2 fallback local skills per
     [overlay-contract.md](../configure-project-skills/references/overlay-contract.md).
     Validate that all repo-local paths are portable forward-slash paths
     staying inside the repository root; surface any broken or missing
     references as pre-flight anomalies in the Flight Plan.
   - If the repository is a monorepo with independently versioned packages and
     no target package(s) were specified, surface the ambiguity in Pre-Flight
     and lock the target package(s) in the Flight Plan before starting.
   - Check `.agents/project-skills/release.md` for `[skip ci]` / `[ci skip]`
     rules on release-prep commits and note sequencing in the Flight Plan
     (never letting `[skip ci]` suppress CI on unverified `impl_sha`, and
     flagging any conflict with enabled tag-triggered workflows so `[skip ci]`
     is omitted when it would suppress tag-push CI).
   - Determine the initial release baseline and starting version for Milestone
     `N1` using `prepare-release`'s baseline rules (user-specified base ref,
     else latest reachable release tag via
     `git -c versionsort.suffix=- tag --merged HEAD --sort=-v:refname`, else
     full history on an untagged first release). If owned version files or the
     changelog are already ahead of the latest reachable Git tag and no
     explicit baseline ref was supplied (for example, resuming an untagged
     batch), flag this as a pre-flight anomaly in the Flight Plan so the user
     confirms the baseline commit SHA and starting version before coding.
5. **Discover and probe CI watching live** (see
   [references/orchestration-protocol.md](./references/orchestration-protocol.md)):
   - If the user explicitly requested a local-only run or opted out of CI
     watching, record `Disabled (local-only run requested)` or
     `Disabled (user opted out)` in the Flight Plan.
   - Otherwise discover CI commands in precedence order:
     1. Declarative `CI Watch & Status Commands` in
        `.agents/project-skills/config.md` — reject unfilled starter template
        placeholders (while permitting runtime parameter tokens such as
        `<sha>`, `<run-id>`, `<branch>` per
        [overlay-contract.md](../configure-project-skills/references/overlay-contract.md))
        and **fail fast** if any configured CI command is invalid or mutating.
     2. Runtime inspection of repository CI configs (such as
        `.github/workflows/*.yml`, `.gitlab-ci.yml`, or equivalent) paired with
        a live read-only CLI and auth probe (for example `gh auth status` +
        `gh run list --branch <branch> --limit 1`, or `glab auth status` +
        `glab ci status`).
   - Inspect discovered CI workflow triggers against `<branch>` (and against
     tags when tagging is requested):
     - If the repository has **no CI workflows**, record
       `Disabled (no CI workflows discovered)` as a pre-flight anomaly so the
       user confirms running without CI watch.
     - If CI workflows exist but **none trigger on pushes to `<branch>`** (for
       example `main`-only, PR-only, or tag-only workflows), record
       `Disabled (no CI workflows trigger on pushes to <branch>)` as a
       pre-flight anomaly so the user confirms before starting.
     - Whenever **either** push-triggered workflows apply to `<branch>` **or**
       tagging is requested and tag-triggered workflows exist, probe the
       watcher CLI live; if no watcher CLI is installed, authenticated, or
       reachable right now, **fail fast in pre-flight** and report what is
       needed.
   - If tagging is requested in the Flight Plan and CI configs contain
     tag-triggered release or publish workflows, surface that side effect
     explicitly in the Flight Plan so the user confirms it up front.
6. **Present the Flight Plan & Gate:**
   - Output the filled **Pre-Flight Flight Plan** template from
     [references/orchestration-protocol.md](./references/orchestration-protocol.md),
     locking in milestone sequence, target branch, remote, target package(s)
     (if monorepo), commit/push/tag policy, release-baseline and version-chain
     tracking, CI watcher commands, CI retry cap (default `3`), and hard-stop
     circuit breakers.
   - **Wait for explicit upfront confirmation** unless all three
     pre-authorisation conditions in **Core Safeguards** are satisfied.
   - **Post-confirmation branch switch (only if mismatched):** Once the Flight
     Plan is confirmed, if the active branch differs from the confirmed target
     branch, check out the confirmed target branch (verifying it exists, the
     working tree remains clean, and local `HEAD` is not behind/diverged from
     `<remote>/<branch>`), then **re-run the read-only target-branch checks
     (Steps 1.2, 1.4, and 1.5)** against the newly checked-out branch before
     entering Step 2 — halting or pausing to re-confirm an updated Flight Plan
     if roadmap status, overlays, release baseline/starting version, or CI
     workflow triggers on `<branch>` differ from the confirmed Flight Plan.

### 2. Sequential Per-Milestone Delivery Loop

Execute each milestone `N` in exact queue order (`N1 → N2 → ...`), completing
every step for Milestone `N` — including green CI (and confirmed tagging, if
enabled) — before starting `N+1`:

1. **Pre-milestone verification:**
   - Confirm active branch matches the confirmed target branch and
     `git status --short` is clean. If unexpected dirty state or branch drift
     appears, halt immediately with a **Resumable Checkpoint Report**.
2. **Plan & build Milestone `<N>` via
   [plan-roadmap-milestone](../plan-roadmap-milestone/SKILL.md):**
   - Inspect Milestone `## <N>.` (or accepted variant per
     [roadmap-contract.md](../plan-roadmap-milestone/references/roadmap-contract.md))
     and relevant source files, then produce the phased implementation plan
     (using all discovered Tier-1 overlays or Tier-2 skills).
   - For non-blocking ambiguities where you would normally ask a clarifying
     question, choose the safest recommended default, log the choice,
     alternatives, and rationale in the **Autonomous Decision Log**, and
     self-approve the plan under the Flight Plan pre-authorisation. If a
     genuine requirement conflict or destructive/irreversible migration has no
     safe default, **trip the circuit breaker and halt**.
   - Execute **one phase at a time**, keeping every quality check mandatory:
     - Implement the phase with tests and matching docs.
     - Run per-phase verification commands and any per-phase QA hooks.
     - Run a strictly read-only [review-changes](../review-changes/SKILL.md)
       review (preferring a fresh read-only review/research subagent with all
       four required items from
       [overlay-contract.md](../configure-project-skills/references/overlay-contract.md),
       or strictly read-only in-context fallback when subagents are
       unavailable).
     - Fix all Blockers, Warnings, Suggestions, and Nits, re-run verification,
       and re-review (refreshing the touched-file list and newly triggered
       companion audit skills) until `APPROVE`.
   - When all phases finish, run the final holistic read-only `review-changes`
     review across the whole milestone diff, run the full verification / CI
     suite plus milestone-end QA hooks, fix any remaining findings, and
     re-review until completely clean.
   - *(Context hygiene)* Where supported by the client, delegate heavy
     milestone execution or reviews to fresh subagents with structured handoffs
     (see [references/orchestration-protocol.md](./references/orchestration-protocol.md))
     so orchestrator quality stays high across long batches.
3. **Commit Milestone `<N>` implementation:**
   - Verify `git status --short` contains only intended Milestone `<N>` files
     (zero scratch files or stray churn).
   - Commit Milestone `<N>` implementation (`impl_sha`) to the confirmed branch
     using the repository's commit convention so `prepare-release` starts from
     a clean working tree and grounded commits.
   - *(Skip-CI safeguard)* If `.agents/project-skills/release.md` mandates
     `[skip ci]` / `[ci skip]` on release-prep commits and branch CI watching
     is active, push `impl_sha` and run Step 2.5's branch CI watch/fix loop to
     green **before** committing a `[skip ci]` release-prep commit so milestone
     code is never left unverified on CI (omit `[skip ci]` when tagging is also
     enabled and `[skip ci]` would suppress tag-triggered workflows). Otherwise
     do **not** attach `[skip ci]` / `[ci skip]` to `release_sha`.
4. **Prepare release metadata via
   [prepare-release](../prepare-release/SKILL.md):**
   - Run `prepare-release <N>` strictly grounded in Milestone `<N>`'s commits:
     - **Baseline ref & version chain:** For `N1`, use the confirmed Flight
       Plan baseline and starting version. For every subsequent milestone
       `N_k` (`k > 1`) in untagged mode, pass `N_{k-1}`'s `final_green_sha` as
       the explicit baseline ref (`<prev-final-sha>..HEAD`) and compute the
       next version increment from `prev_version` in the owned version-bearing
       files (expecting owned version files to be ahead of the latest Git tag)
       so release notes and version bumps never duplicate or collide with
       `N_{k-1}`.
     - Treat the confirmed target branch as the intended branch for this batch
       (logging any difference from `release.md`'s default release branch in
       the Decision Log).
     - Pick the recommended version bump per `prepare-release`'s versioning
       guide and log the rationale in the Decision Log. Respect the
       repository's documented roadmap status convention (`[x]` vs `[~]` on an
       integration branch, logging the convention used).
     - If tagging was explicitly confirmed in the Flight Plan, check early
       that the target tag does not exist locally (`git tag -l "<tag>"`) or
       remotely (`git ls-remote --tags <remote> "refs/tags/<tag>"`); halt on
       collision or unreachable remote tag verification.
     - Self-approve and apply the release-prep edits, run the repository's full
       verification / CI suite plus approved local pre-tag hooks (never
       auto-running post-release, deploy, or external sync hooks unless
       explicitly approved in the Flight Plan), and run the strictly read-only
       `review-changes` pass (propagating all four subagent items) until
       `APPROVE`.
   - Commit the verified release-prep edits (`release_sha`) using the
     repository's commit convention. **Do not create or push any Git tag yet**
     (tagging happens only after branch CI passes in Step 2.5).
5. **Push branch, run the provider-agnostic CI watch/fix loop, and tag only
   after green CI:**
   - If this is a local-only (no-push) run confirmed in the Flight Plan, skip
     pushing and CI watching and proceed to Step 2.6.
   - Push **only the confirmed branch** to `<remote>` (never push a tag before
     branch CI is green).
   - Determine branch CI verification status and `final_green_sha`:
     - **If branch CI watching is disabled** per the confirmed Flight Plan, set
       `final_green_sha = HEAD`.
     - **If pushing a `release.md`-mandated `[skip ci]` `release_sha` after
       `impl_sha` already passed remote branch CI in Step 2.3** (and
       `release_sha` passed full local verification + read-only
       `review-changes` `APPROVE` in Step 2.4), exempt `release_sha` from the
       post-push branch CI wait / zero-run circuit breaker and set
       `final_green_sha = release_sha` (recording `impl_sha`'s passing CI run
       reference).
     - **Otherwise (branch CI watching is active for `HEAD`):**
       - Wait for **every** CI workflow run triggered by the pushed `HEAD`
         commit SHA to finish using the pre-flight-verified CI watcher. If
         expected push-triggered workflows fail to register after a bounded
         startup wait, **trip the circuit breaker** rather than treating zero
         runs as green.
       - If all triggered workflows pass, record the passing CI run
         reference(s) and set `final_green_sha = HEAD`.
       - If any triggered workflow ends in a non-passing state (`failure`,
         `cancelled`, `timed_out`, `action_required`, `startup_failure`,
         `stale`, or provider equivalents):
         1. Increment the milestone's CI fix attempt counter. If it exceeds the
            confirmed retry cap (default `3`), **trip the circuit breaker** and
            halt with a **Resumable Checkpoint Report**.
         2. Inspect the failing job logs using the discovered failed-log
            command.
         3. Classify the failure: if it stems from missing secrets/credentials,
            permission denials, manual approval gates (`action_required`), or
            an external runner/service outage unfixable via repository code,
            **trip the circuit breaker** instead of burning retries.
         4. Fix the root cause locally, run the repository's local verification
            checks, and run a strictly read-only `review-changes` pass
            (propagating all four subagent items) on the fix diff. If the
            review returns `CHANGES REQUESTED`, fix review findings, re-run
            local verification, and re-review (refreshing touched files and any
            newly triggered companion skills) until `APPROVE` locally before
            pushing — local review iterations do **not** consume an additional
            remote CI retry attempt.
         5. Commit the fix as a new forward commit (never amend or force-push
            pushed commits), push `<branch>` to `<remote>`, and re-watch CI for
            the new `HEAD` commit SHA.
         6. Log the CI failure cause and fix commit SHA in the Decision Log.
   - **Tagging (only when explicitly confirmed in the Flight Plan, and only
     after `final_green_sha` is verified above):**
     - Re-verify tag absence locally (`git tag -l "<tag>"`) and remotely
       (`git ls-remote --tags <remote> "refs/tags/<tag>"`). Halt via circuit
       breaker on collision or unreachable remote check.
     - Create the Git tag on `final_green_sha` using the repository's tag
       format, push the tag to `<remote>`, and watch any tag-triggered workflow
       to completion. If an expected tag-triggered workflow fails to register
       or ends in a non-passing state, **trip the circuit breaker and halt
       immediately** (never delete, move, or force-push an already-pushed tag).
6. **Checkpoint & advance:**
   - Confirm `git status --short` is clean and branch CI passed per Step 2.5
     (when CI watch is active).
   - Record the milestone checkpoint (`final_green_sha = HEAD`, `impl_sha`,
     `release_sha`, `ci_fix_shas`, `version`, tag if created, CI run
     status/URL, and decisions made), set `prev_final_sha = final_green_sha`
     and `prev_version = version`, and proceed immediately to Milestone `N+1`.

### 3. Deliver Final Summary & Decision Log (or Stage-Aware Halt Report)

- **When all milestones complete cleanly:** Output the **Consolidated Batch
  Summary** and **Autonomous Decision Log** from
  [references/orchestration-protocol.md](./references/orchestration-protocol.md),
  including every delivered milestone, version bumped, commit SHAs, CI run
  results, every autonomous default taken with rationale, and any remaining
  human follow-ups (including any unexecuted post-release / deployment / sync
  hooks from `.agents/project-skills/release.md`, opening a pull request to the
  release branch, or cutting final release tags).
- **When a hard-stop circuit breaker triggers:** Stop without modifying further
  milestones or discarding partial working-tree changes, and output the
  stage-aware **Resumable Checkpoint Report** from
  [references/orchestration-protocol.md](./references/orchestration-protocol.md)
  so the user can resolve the blocker and resume cleanly without re-running
  already-committed work.

# Project Overlay Contract & Skill Composition Guide

Canonical specification for optional per-workflow project overlays under
`.agents/project-skills/` and companion skill composition across all
`project-skills` workflows.

## 1. Per-Workflow Overlay Layout

Consuming repositories may optionally add `.agents/project-skills/` at the
repository root (outside any installed plugin or provider skill directory so
upstream updates never conflict with local customisations, and shared cleanly
across all coding agents). Every file is optional — create only the files that
add real project-specific value:

| Overlay file | Loaded by | Purpose | Starter template |
|---|---|---|---|
| `.agents/project-skills/config.md` | All workflows | Shared repo settings: non-default roadmap path, branch/commit conventions (including optional integration branch), canonical verification commands, optional read-only CI watch/status commands, and doc/spelling conventions. | [config.md](../assets/project-skills/config.md) |
| `.agents/project-skills/review.md` | `review-changes` (and review subagents) | Domain review lenses by subsystem/layer, path-conditional companion audit skills, and domain verification gaps to report read-only. | [review.md](../assets/project-skills/review.md) |
| `.agents/project-skills/plan.md` | `plan-roadmap-milestone` (including when orchestrated by `ship-milestones`, and optionally `init-roadmap` Mode A for **Architecture Layers**) | Layer-to-path/doc/skill map, domain planning constraints, and per-phase vs milestone-end QA companion hooks. | [plan.md](../assets/project-skills/plan.md) |
| `.agents/project-skills/release.md` | `prepare-release` (including when orchestrated by `ship-milestones`) | Release branch/PR policy, owned version files and artefact mapping, required release-notes callouts, and pre-tag/post-release companion hooks. | [release.md](../assets/project-skills/release.md) |

Keep overlays concise and non-duplicative: reference `AGENTS.md` or existing
design docs for broad coding rules, and put only workflow-specific lenses,
triggers, mappings, and release hooks in `.agents/project-skills/*.md`.

## 2. Roadmap Path Resolution Precedence

`init-roadmap`, `plan-roadmap-milestone`, `review-changes` (when inspecting
milestone context), `prepare-release`, and `ship-milestones` resolve the target
roadmap path in this exact order:

1. **Explicit user path** in the prompt (for example `@docs/ROADMAP.md` or
   `@ROADMAP.md`) or a **resolved roadmap path passed by a parent agent** (when
   `review-changes` is delegated by `plan-roadmap-milestone`,
   `prepare-release`, or `ship-milestones`).
2. **Configured path** declared in `.agents/project-skills/config.md` (if that
   file exists and specifies a portable repository-relative roadmap path).
3. **Default repository root** (`ROADMAP.md` or `roadmap.md`, stopping to ask
   which is canonical — or stopping/flagging under **Verification Gaps** in
   `review-changes` — if both exist on a case-sensitive filesystem).

### Conflict & Missing-Path Handling

- If `.agents/project-skills/config.md` declares a non-root roadmap path **and**
  a different root `ROADMAP.md` / `roadmap.md` also exists (without an explicit
  `@path` from the user or a parent-passed resolved path), pause and confirm
  which roadmap is canonical rather than guessing silently (in
  `review-changes`, stop or flag the discrepancy under **Verification Gaps**).
- If `.agents/project-skills/config.md` declares a path that is an unfilled
  placeholder, escapes the repository root (including via symlinks), or uses a
  non-portable format (absolute path, `~` home path, Windows drive letter,
  `file://` URI, or backslashes), **stop** and report the broken configuration
  (or stop/flag under **Verification Gaps** in `review-changes`) rather than
  silently falling back to Step 3 (root `ROADMAP.md`) or reading outside the
  repository.
- If a valid configured roadmap path does not yet exist on disk:
  - `init-roadmap` uses it as the scaffold target (Mode A) unless the user
    explicitly requested an audit.
  - `plan-roadmap-milestone` stops immediately and offers to scaffold it with
    `init-roadmap`.
  - `ship-milestones` stops immediately in read-only Pre-Flight and offers to
    scaffold it with `init-roadmap`.
  - `review-changes` never falls back to root `ROADMAP.md`; it stops or flags
    the missing configured roadmap under **Verification Gaps**.
  - `prepare-release` stops if a milestone number was requested; otherwise flags
    the missing configured roadmap in **Readiness Findings** and continues from
    Git history only if confirmed or appropriate.

## 3. Two-Tier Discovery & Subagent Propagation

Every core workflow uses two-tier discovery so overlays work cleanly when
configured and degrade gracefully in repositories that have not configured them
yet:

- **Tier 1 (Explicit overlays):**
  1. Read `.agents/project-skills/config.md` (if present).
  2. Read the workflow's matching overlay (`review.md`, `plan.md`, or
     `release.md`) if present.
  3. Resolve any companion skills whose trigger conditions match the current
     diff, touched layers, or release scope, reading their `SKILL.md` files on
     demand.
- **Tier 2 (Zero-config fallback):**
  - When no matching workflow overlay exists, inspect local
    `.agents/skills/*/SKILL.md`, `.agents/skills.json` entries,
    provider-specific local skill directories (`.claude/skills/`,
    `.cursor/skills/`, `.codex/skills/`, `.gemini/skills/`, `.github/skills/`),
    legacy `.agent/` / `_agents/` skill directories, and workspace plugins
    under `.agents/plugins/` (excluding `project-skills` itself and installed
    copies of its seven bundled skills: `init-roadmap`,
    `plan-roadmap-milestone`, `review-changes`, `prepare-release`,
    `configure-project-skills`, `content-formatting`, `ship-milestones`) for
    skills covering domain review/auditing, verification/QA, or release
    packaging.
  - Extract only their domain invariants, checklists, and verification/release
    specifics while keeping the core `project-skills` safety contract and
    output format authoritative.
- **Subagent propagation (required for delegated reviews):**
  - Whenever `plan-roadmap-milestone` (phase review or final holistic review),
    `prepare-release` (release-prep diff review), or `ship-milestones`
    (delegated phase, holistic, release-prep, or CI-fix diff reviews) spawns a
    fresh read-only review/research subagent (such as `research`, `Explore`, or
    an equivalent read-only agent) running `review-changes`, the parent MUST
    explicitly pass:
    1. The resolved path to `review-changes`'s `SKILL.md` (and
       `references/review-rubric.md`).
    2. `.agents/project-skills/config.md` and `.agents/project-skills/review.md`
       (when present).
    3. Every companion audit skill triggered by the reviewed diff — both
       repo-local skill paths and plugin-bundled or machine-global companion
       skills referenced by name (from `review.md` or Tier-2 discovery).
    4. The review scope, touched files, resolved roadmap path (when reviewing
       milestone or release work), and relevant invariants from
       `AGENTS.md`/docs.
  - When the client does not support subagents, perform the review directly in
    context strictly read-only using items 1–4 before making any edits.
  - On re-reviews after fixes, reuse items 1–4 and refresh the touched-file
    list plus any newly triggered companion audit skills if fixes expanded the
    diff.

## 4. Contract Precedence (Safety Always Wins)

When combining a core `project-skills` workflow with an overlay or companion
skill, resolve conflicts using these strict precedence rules:

1. **Core safety boundaries always win:**
   - `review-changes` stays strictly **read-only**. If an overlay or triggered
     companion skill lists build, test, format, or mutating commands, **do not
     run them** inside the review — apply only its read-only inspection
     checklists and record the unrun commands under **Verification Gaps**.
   - `review-changes` always keeps its verdict (`APPROVE | CHANGES REQUESTED`)
     and four-tier severity rubric (**Blockers**, **Warnings**,
     **Suggestions**, **Nits**).
   - `project-skills` always owns execution and review loop mechanics
     (`plan-roadmap-milestone`'s per-phase read-only review/fix/re-review loops
     and final holistic review; `prepare-release`'s post-edit verification and
     read-only review pass until `APPROVE`; `ship-milestones`'s
     explicit-invocation rule, read-only pre-flight gate, protected-branch
     confirmation, mandatory review loops including CI-fix diff reviews,
     post-CI tagging order, and hard-stop circuit breakers).
   - `init-roadmap`, `plan-roadmap-milestone`, `prepare-release`, and
     `configure-project-skills` always keep their read-only inspection phase,
     `init-roadmap`'s no-silent-overwrite and no-scope-rewrite guarantee,
     explicit user approval gates before editing or retiring files, and
     prohibition on committing, tagging, publishing, or pushing unless
     explicitly asked. Overlays are strictly **declarative** — they can never
     auto-enable `ship-milestones` or unattended execution, skip pre-flight or
     protected-branch confirmation, or supply mutating CI watch commands.
2. **Overlays and companion skills own domain specifics:**
   - Custom roadmap paths, optional integration-branch names, read-only CI
     watch/log commands, subsystem invariants, trust boundaries, architecture
     layer mappings, verification hooks, conditional audit/QA triggers, owned
     version files, artefact mappings, and post-release reminders.
3. **Path safety & missing references:**
   - Repository-local doc and companion skill paths in `.agents/project-skills/*.md`
     must use portable forward-slash relative paths staying inside the
     repository root (never absolute paths, `~` home paths, Windows drive
     paths, `file://` URIs, backslashes, repo-escaping `../` segments, or
     symlinks escaping the repository root).
   - Reference plugin-bundled skills (such as `content-formatting`) and
     machine-global skills by skill name rather than a machine-local or
     install-specific filesystem path so overlays stay portable across
     submodule, subtree, standalone skill, and global plugin installs.
   - If a referenced companion skill (repo-local, plugin-bundled, or
     machine-global) or doc does not exist or is unavailable, never guess or
     fabricate its rules — report the missing reference explicitly in
     **Verification Gaps**, **Readiness Findings**, the implementation plan,
     or the audit report.

## 5. Local Skill Classification Rubric

When onboarding `project-skills` into a repository with existing local skills
(under `.agents/skills/*` or provider-specific directories such as
`.claude/skills/*`, `.cursor/skills/*`, `.codex/skills/*`, `.gemini/skills/*`,
or `.github/skills/*`), exclude unmodified installed copies of
`project-skills`'s own bundled skills and classify each repo-authored skill
into one of three categories:

| Category | Signals | Recommended handling |
|---|---|---|
| **Overlapping workflow skill** | Duplicates end-to-end scope of `init-roadmap`, `plan-roadmap-milestone`, `review-changes`, `prepare-release`, `content-formatting`, or `ship-milestones` (for example, a repo-specific diff/PR review, release wrapper, autonomous milestone runner, or general human-readable writing skill). | **Extract & Retire (Recommended default):** Extract unique domain lenses, checklists, and release specifics into `.agents/project-skills/{config,review,plan,release}.md`, then retire the redundant wrapper skill *after explicit user approval* to eliminate trigger collisions and conflicting contracts (checking `AGENTS.md`, `README.md`, CI, and other skills for references to clean up in the same proposal).<br>**Bridge (Multi-agent option):** For repos also used by coding agents that do not load `project-skills`, keep the local skill as a companion — either pointing it at `.agents/project-skills/*.md` as the single source of truth or referencing its domain-only section from the overlay — and document `project-skills` entrypoints as primary in `AGENTS.md`. **Exact name collisions:** Repo-authored workspace skills in `.agents/skills/` (or provider-specific skill directories such as `.claude/skills/`) can shadow plugin-bundled skills on identical names (`init-roadmap`, `plan-roadmap-milestone`, `review-changes`, `prepare-release`, `configure-project-skills`, `content-formatting`, `ship-milestones`), so **Extract & Retire** (or renaming the bridged local skill) is required for the bundled skill to remain invokable. Never retire unmodified installed copies of `project-skills` itself. Overlapping skills inside third-party workspace plugins under `.agents/plugins/` should be flagged rather than edited or retired inside the plugin tree. |
| **Companion / hook skill** | Performs a distinct specialised check or procedure useful at a workflow milestone (security audit, smoke/E2E QA runbook, domain brand/style or docs compliance audit, screenshot capture, deployment, site sync). | **Keep standalone + wire trigger:** Leave the skill untouched in its local skill directory (such as `.agents/skills/` or `.claude/skills/`) so it stays directly invokable, and reference it from `.agents/project-skills/{review,plan,release}.md` with explicit trigger conditions. Plugin-bundled skills such as `content-formatting` can also be wired by name in `review.md` (read-only clarity lens for human-facing docs/copy) and `release.md` (user-facing release-notes polish). |
| **Unrelated standalone skill** | Handles domain operations unrelated to roadmap/plan/review/release workflows (for example, service debugging or local troubleshooting). | **Leave untouched:** Do not move, edit, or wire unless the user explicitly asks. |

## 6. Overlay Audit Rubric & Report Template

Used by `configure-project-skills` in **Mode B (Audit & Update)** and as a
post-write verification check in **Mode A**.

### Contract Violations (Must Fix)

- **Unfilled template placeholders:** Any remaining starter placeholder markers
  (such as `<ROADMAP.md or docs/ROADMAP.md>`,
  `<develop or integration branch for batch delivery>`,
  `<format check command>`, `<lint command>`, `<test command>`,
  `<read-only CI watch command>`, `<read-only CI failed-log command>`,
  `<Subsystem or Layer A>`, `<path-or-subsystem-glob>`, `<audit-skill>`,
  `<layer-a>`, `<qa-skill>`, `<build/output-path>`, `<pre-release-skill>`,
  `<post-release-skill>`, or other unfilled `<...>` starter prompts). Unfilled
  starter placeholders inside `## Canonical Verification Commands` fenced
  blocks **are** Contract Violations (distinguish these from genuine CLI
  parameter syntax such as `<tag>`, `<version>`, `<branch>`, `<sha>`, or
  `<run-id>` in illustrative or parameterised command examples).
- **Broken or non-portable local paths:** Any repository-local path referenced
  in `.agents/project-skills/*.md` that uses backslashes, an absolute path, a
  `~` home path, a Windows drive letter, a `file://` URI, a repo-escaping `../`
  segment, or a symlink escaping the repository root; plus:
  - **Checked-in file/directory references** (roadmap path, docs, architecture
    layer paths, owned version files, and repo-local companion `SKILL.md`
    paths) that do not exist on disk with exact casing.
  - **Path globs in `review.md`** whose base prefix or pattern does not match
    any existing repository paths.
  - **Generated build outputs in `release.md`** that are non-portable or escape
    the repository root (pre-build existence on disk is not required).
- **Safety-contract conflicts:** Instructions that direct `review-changes` to
  modify files or execute build, test, format, or mutating commands, weaken
  verdict/severity rubrics, skip review loops, bypass approval gates or
  `init-roadmap`'s no-silent-overwrite/no-scope-rewrite guarantee, auto-enable
  `ship-milestones` or unattended execution, skip `ship-milestones`'s
  pre-flight or protected-branch confirmation, disable `ship-milestones`
  hard-stop circuit breakers, place mutating commands under
  `CI Watch & Status Commands`, or commit/tag/publish/push automatically
  without explicit user approval.
- **Unrecognised overlay filename or empty file:** Empty overlay files, or
  unrecognised files inside `.agents/project-skills/` that no workflow loads
  (resolve by consolidating content into `config.md`, `review.md`, `plan.md`,
  or `release.md`, or removing the file).

### Advisory Hygiene (Non-Blocking)

- **Unmapped local skills:** Repo-authored local skills (under `.agents/skills/*`
  or provider-specific skill directories, excluding installed copies of
  `project-skills`'s own bundled skills) that appear to overlap with core
  workflows or serve as useful companion hooks but are not yet classified or
  wired into `.agents/project-skills/*.md`.
- **Command or path drift:** Verification commands, CI watch/status commands,
  branch names, roadmap paths, layer paths, verification hooks, path triggers,
  or verification gaps across `config.md`, `plan.md`, `review.md`, and
  `release.md` that have drifted from CI workflows, `AGENTS.md`, or repository
  manifests.
- **Excessive duplication:** Large verbatim copies of `AGENTS.md` or design docs
  that could be replaced with concise invariants and doc pointers.
- **Empty boilerplate sections:** Leftover template headings with no real
  project-specific content.

### Audit Report Template

```markdown
## Overlay Audit: PASS | NEEDS ALIGNMENT

**Directory:** `.agents/project-skills/`
**Files inspected:** `<list of present overlay files>`

### Contract Violations
- **<file> (`<check>`)**: <exact issue observed>.
  - **Proposed fix:** <minimal fix preserving author intent>.

### Advisory Hygiene
- **<file or area>**: <observed drift, duplication, or unmapped local skill — or "None noted.">

### Local Skill Classification Summary
- **Overlapping:** `<skill names or "None">`
- **Companion hooks:** `<skill names (wired / unwired) or "None">`
- **Unrelated standalone:** `<skill names or "None">`

### Next Step
- <If PASS: confirm overlays are ready for `init-roadmap`, `plan-roadmap-milestone`, `review-changes`, `prepare-release`, `content-formatting`, and `ship-milestones`, offering any optional Advisory Hygiene updates only if requested.>
- <If NEEDS ALIGNMENT: ask for explicit approval to apply the proposed fixes above.>
```

- Write `None.` under **Contract Violations** when the verdict is `PASS`.
- Use `PASS` only when there are **zero Contract Violations**.

# AGENTS.md

Instructions for AI coding agents integrating `project-skills` into another
repository or maintaining `project-skills` itself.

---

## 1. Integrating `project-skills` Into a Target Project

Follow this procedure when a user asks you to add `project-skills` to a fresh
or existing repository.

### Step 1: Inspect the target repository first

Before modifying any files, inspect the target repository's current state:

1. Check Git status and remote setup (`git status --short`,
   `git branch --show-current`). Never overwrite or stage unrelated uncommitted
   work.
2. Check existing customisations under `.agents/`, `.claude/skills/`,
   `.cursor/skills/`, `.codex/skills/`, `.gemini/skills/`, `.github/skills/`,
   legacy `.agent/` / `_agents/`, `AGENTS.md`, `GEMINI.md`, and `CLAUDE.md`.
   - Classify any repo-authored project-specific skills per
     [overlay-contract.md](./skills/configure-project-skills/references/overlay-contract.md)
     (excluding unmodified installed copies of `project-skills`'s own bundled
     skills):
     - **Overlapping workflow skills** (duplicating `init-roadmap`,
       `plan-roadmap-milestone`, `review-changes`, `prepare-release`,
       `content-formatting`, or `ship-milestones`):
       recommend **Extract & Retire** by default (extract unique domain rules
       into `.agents/project-skills/{config,review,plan,release}.md` and retire
       the duplicate wrapper after explicit approval), or offer **Bridge** for
       multi-agent repositories (noting that workspace skills in
       `.agents/skills/` or provider-specific skill directories shadow plugins
       on identical skill names, so exact name collisions require **Extract &
       Retire** or renaming).
     - **Companion / hook skills** (domain audits, QA/smoke runbooks,
       screenshots, deployment, or sync): keep standalone in their local skill
       directory (such as `.agents/skills/` or `.claude/skills/`) and wire
       trigger conditions into `.agents/project-skills/*.md`.
     - **Unrelated standalone skills** (ops, debugging, etc.): leave untouched.
   - Confirm no plugin directory already claims `"name": "project-skills"`.
3. Check whether a roadmap already exists at the repo root (`ROADMAP.md` or
   `roadmap.md`) or a common docs path (for example `docs/ROADMAP.md`, or a
   path referenced by `AGENTS.md` or `.agents/project-skills/config.md`).
4. Note the project's top-level directories, language/stack, and CI checks
   (`.github/workflows/`, `Makefile`, `package.json`, `Cargo.toml`,
   `pyproject.toml`, `go.mod`, etc.).

### Step 2: Add `project-skills` to the target project

For Git-based installs, always pull from the **`dist`** branch (the clean
consumer distribution published automatically from `main`, excluding
`project-skills`'s own `ROADMAP.md`, `AGENTS.md`, `CHANGELOG.md`, `.agents/`,
`.github/`, `.gitignore`, and `scripts/`). Choose the integration method
matching the user's coding agent (if none was specified inside an Antigravity
Git workspace, default to **Option A — Git submodule**):

- **Option A — Antigravity per-project Git submodule (default for shared Antigravity repos):**
  - Prefer the HTTPS URL for public or team repos (clones cleanly without SSH
    keys), or the SSH URL (`git@github.com:sentrychris/project-skills.git`)
    when the repository already uses SSH submodules or the user specifies SSH:
    ```sh
    git submodule add -b dist https://github.com/sentrychris/project-skills.git .agents/plugins/project-skills
    ```
  - Note: CI build workflows do **not** need `submodules: true` unless CI
    explicitly inspects `.agents/`.
- **Option B — Antigravity per-project Git subtree (zero submodule setup on clone):**
  ```sh
  git subtree add --prefix .agents/plugins/project-skills https://github.com/sentrychris/project-skills.git dist --squash
  ```
- **Option C — Antigravity machine-global plugin (applies to all projects on this host):**
  ```sh
  git clone --branch dist https://github.com/sentrychris/project-skills.git ~/.gemini/config/plugins/project-skills
  ```
  *(On Windows PowerShell: `"$env:USERPROFILE\.gemini\config\plugins\project-skills"`.)*
- **Option D — Claude Code plugin / marketplace:**
  ```text
  # One-step install (Claude Code 2.1.275+)
  /plugin install project-skills --marketplace sentrychris/project-skills
  ```
  *(Or two-step: `/plugin marketplace add sentrychris/project-skills` followed by `/plugin install project-skills@project-skills`.)*
- **Option E — Gemini CLI extension:**
  ```sh
  gemini extensions install https://github.com/sentrychris/project-skills --ref dist
  ```
- **Option F — Cursor, OpenAI Codex, GitHub Copilot & other Agent Skills clients:**
  ```sh
  npx skills add sentrychris/project-skills
  ```
  *(Installs the seven self-contained skills into `.agents/skills/` or the chosen client's skill directory; Cursor plugin setups can also load `.cursor-plugin/plugin.json` from the repo root or `dist`.)*

### Step 3: Ensure `ROADMAP.md` exists and matches the contract

`plan-roadmap-milestone` requires a `ROADMAP.md` matching
[roadmap-contract.md](./skills/plan-roadmap-milestone/references/roadmap-contract.md)
(once the plugin is installed, `/init-roadmap` also provides this scaffolding
and read-only contract audit workflow):

- **If `ROADMAP.md` does not exist:**
  1. Start from [skills/init-roadmap/assets/ROADMAP.md](./skills/init-roadmap/assets/ROADMAP.md)
     (identical to [templates/ROADMAP.md](./templates/ROADMAP.md)).
  2. Replace `<Project Name>` and the current release version with the target
     project's actual values from its `README.md` or manifest.
  3. Populate **Architecture Layers** from the target repository's real
     directory layout (or omit the section for single-package projects).
  4. If the user has already described initial goals or milestones, draft
     Milestone `## 1.` (and subsequent milestones) with `[ ]` checkboxes.
     Otherwise, ask the user for their initial Milestone 1 goals rather than
     committing placeholder text (`Initial Deliverable One`).
- **If the roadmap already exists:**
  1. Audit it against `roadmap-contract.md` (numbered `## <n>.` headings and
     `[ ]` / `[~]` / `[x]` checkboxes).
  2. Never rewrite existing roadmap scope silently. If headings or checkboxes
     do not match the contract, propose the minimal structural edit and ask
     before modifying it.
  3. If the canonical roadmap lives at a non-root path (such as
     `docs/ROADMAP.md`), record it in `.agents/project-skills/config.md` via
     `/configure-project-skills` so every workflow resolves it automatically.

### Step 4: Configure optional project overlays & wire `AGENTS.md` (optional, recommended)

If the target repository has domain-specific review lenses, non-root roadmap
paths, custom release rules, or existing repo-authored local skills, run
[configure-project-skills](./skills/configure-project-skills/SKILL.md)
(`/configure-project-skills`) behind an explicit approval gate to scaffold or
migrate optional per-workflow overlays under `.agents/project-skills/`
(`config.md`, `review.md`, `plan.md`, `release.md`).

If the target repository has an `AGENTS.md` (or `GEMINI.md` / `CLAUDE.md`) —
or the user wants one created — add a short pointer block so future sessions
immediately know the milestone workflow and verification commands:

```markdown
## Roadmap & Review Workflow

- Track prioritised milestones in [ROADMAP.md](ROADMAP.md) using numbered
  `## <n>.` sections and `[ ]` / `[~]` / `[x]` checkboxes (scaffold or audit
  with `/init-roadmap`).
- Plan and execute milestones with `/plan-roadmap-milestone <n>` (or
  `/plan @ROADMAP.md <n>` where supported; phased plan with approval gate,
  per-phase read-only review/fix/re-review loops, and final verification).
- Run standalone read-only reviews with `/review-changes`.
- Polish or audit human-facing docs, READMEs, and release notes with
  `/content-formatting`.
- Draft release notes, version checklists, and `ROADMAP.md` release updates
  with `/prepare-release`.
- Deliver a sequence of milestones end to end (only when explicitly requested)
  with `/ship-milestones <range-or-list>` (upfront pre-flight gate, mandatory
  review loops, release prep, push, CI watch/fix, and circuit breakers).
- Configure or audit optional per-workflow project overlays under
  `.agents/project-skills/` with `/configure-project-skills`.
```

If the target project has no documented CI/verification commands in `AGENTS.md`
yet, include a short **Checks** snippet listing its actual format, lint,
type-check, and test commands so `plan-roadmap-milestone`, `prepare-release`,
and `ship-milestones` can run them without guessing.

If you added a Git submodule (Option A), also check whether the target repo's
`README.md` or `AGENTS.md` should note `git clone --recurse-submodules` (or
`git submodule update --init --recursive`) for contributors.

### Step 5: Verify the integration

Before finishing, verify:

1. The installed provider manifest parses cleanly (`.agents/plugins/project-skills/plugin.json`
   or `~/.gemini/config/plugins/project-skills/plugin.json` for Antigravity;
   `.claude-plugin/plugin.json` for Claude Code; `gemini-extension.json` for
   Gemini CLI; `.cursor-plugin/plugin.json` for Cursor) — or, for standalone
   Agent Skills installs, the seven skill folders exist under `.agents/skills/`
   (or the target provider's skill directory).
2. All seven bundled skills exist at
   `init-roadmap/SKILL.md` (with `assets/ROADMAP.md`),
   `plan-roadmap-milestone/SKILL.md`, `review-changes/SKILL.md`,
   `content-formatting/SKILL.md`, `prepare-release/SKILL.md`,
   `configure-project-skills/SKILL.md` (with
   `assets/project-skills/{config,review,plan,release}.md`), and
   `ship-milestones/SKILL.md` (with `references/orchestration-protocol.md`),
   plus root `templates/ROADMAP.md` and `templates/project-skills/` for
   full-bundle installs.
3. The canonical roadmap (`ROADMAP.md` or configured non-root path) exists,
   contains no `<Project Name>` / `Initial Deliverable` placeholders, and has
   at least one numbered `## 1.` milestone. If `.agents/project-skills/*.md`
   overlays were created, confirm they contain zero unfilled placeholders and
   pass the overlay audit rubric.
4. `git status --short` shows only the intended integration changes.
5. Do **not** commit or push the target repository's changes unless the user
   asked you to. Report what was added and show the user how to run
   `/init-roadmap`, `/configure-project-skills`, `/plan-roadmap-milestone 1`
   (or `/plan @ROADMAP.md 1`), `/review-changes`, `/content-formatting`,
   `/prepare-release`, and `/ship-milestones <range-or-list>` (explicit
   invocation only; noting `/project-skills:<skill>` namespacing in Claude
   Code plugins).

---

## 2. Maintaining `project-skills` Itself

Follow these rules when editing files inside `project-skills`:

- **Keep it strictly project-agnostic.** Never hardcode language-specific
  toolchains, framework names, or repository-specific paths/docs inside skills
  or templates; rely on runtime project discovery instead.
- **Keep all provider manifests valid and in strict parity.**
  - `plugin.json` (Antigravity) must use only supported top-level fields
    (`name`, `displayName`, `description`, `logo`, `suggestedPrompts`,
    `version`, `author`, `homepage`, `repository`, `disabled`) — unknown fields
    are silently discarded.
  - Keep `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`,
    `gemini-extension.json`, and `.cursor-plugin/plugin.json` valid against
    their provider schemas and in exact metadata/version parity with
    `plugin.json`.
- **Keep bundled skill assets synced and `skills/` self-contained.** Maintain
  exact content parity between `templates/ROADMAP.md` ↔
  `skills/init-roadmap/assets/ROADMAP.md` and `templates/project-skills/*.md`
  ↔ `skills/configure-project-skills/assets/project-skills/*.md`, and keep
  every relative Markdown link inside `skills/` resolving within `skills/` so
  standalone installs (`npx skills add`, `.agents/skills/`, `.claude/skills/`)
  never break.
- **Preserve progressive disclosure.** Keep each `SKILL.md` focused and move
  detailed schemas or rubrics into `references/`. Do not add an always-on
  `rules/AGENTS.md` inside the plugin unless there is a compelling reason for
  it to load on every turn in every consuming repo.
- **Preserve skill safety contracts.** Never weaken `review-changes`'s
  strictly read-only guarantee, `init-roadmap`'s read-only audit /
  no-silent-overwrite guarantee, `plan-roadmap-milestone`'s approval gate and
  per-phase read-only review loops, `prepare-release`'s approval gate and
  prohibition on committing, tagging, publishing, or pushing unless explicitly
  asked, `configure-project-skills`'s read-only audit and approval-gated
  overlay creation and skill retirement guarantees, `content-formatting`'s
  read-only audit boundary and protection of agent-facing contract files, or
  `ship-milestones`'s explicit-invocation rule, read-only pre-flight gate,
  protected-branch guard, mandatory review loops, post-CI tagging order, and
  hard-stop circuit breakers.
- **Keep consumer distribution clean (`main` vs `dist`).** `main` is the
  development branch; `.github/workflows/publish-dist.yml` builds (via
  `scripts/build-dist.mjs`) and publishes only the strict allowlist defined in
  `scripts/validate.mjs` (`DIST_ALLOWLIST_TYPES`: `.claude-plugin/`,
  `.cursor-plugin/`, `gemini-extension.json`, `plugin.json`, `LICENSE`,
  `README.md`, `assets/`, `skills/`, `templates/`) to `dist` via incremental
  fast-forward commits (skipping empty diffs when only dev files change). Keep
  runtime plugin files free of development-only references so `dist` always
  validates with zero broken relative links.
- **Dogfood the roadmap workflow.** Track prioritised work for `project-skills`
  itself in [ROADMAP.md](./ROADMAP.md) (`.agents/skills.json` exposes `skills/`
  directly inside this workspace and `.agents/project-skills/` holds local
  workflow overlays on `main`, so `/init-roadmap`, `/configure-project-skills`,
  `/plan-roadmap-milestone <n>` / `/plan @ROADMAP.md <n>`, `/review-changes`,
  `/content-formatting`, `/prepare-release`, and explicit `/ship-milestones`
  work natively here).
- **Run all validation checks before committing.** Run the commands under
  **Checks** below so all provider manifests, `assets/logo.svg`,
  `.agents/skills.json`, `SKILL.md` frontmatter, relative Markdown links
  (including `skills/` containment), synced starter templates, roadmap
  contracts, and the dry-run `dist` build match
  `.github/workflows/validate.yml`. When Claude Code CLI is installed locally,
  `claude plugin validate .` provides an extra live manifest check.

### Checks

Requires Node.js 22+ (matches CI; zero external dependencies):

```sh
# 1. Unit tests for validator and dist builder
node --test scripts/*.test.mjs

# 2. Validate development tree (main mode)
node scripts/validate.mjs

# 3. Build and validate consumer dist payload (macOS / Linux)
(
  TMP_DIST="$(mktemp -d)" || exit 1
  trap 'rm -rf "$TMP_DIST"' EXIT
  node scripts/build-dist.mjs --out "$TMP_DIST/dist" &&
    node scripts/validate.mjs --root "$TMP_DIST/dist" --dist
)
```

Windows PowerShell equivalent for step 3:

```powershell
$tmp = Join-Path ([System.IO.Path]::GetTempPath()) "project-skills-dist-$PID"
try {
  node scripts/build-dist.mjs --out $tmp
  if ($LASTEXITCODE) { throw "dist build failed (exit $LASTEXITCODE)" }
  node scripts/validate.mjs --root $tmp --dist
  if ($LASTEXITCODE) { throw "dist validation failed (exit $LASTEXITCODE)" }
} finally {
  Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
}
```

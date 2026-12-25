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
2. Check existing customisations under `.agents/`, `.agent/`, `_agents/`,
   `AGENTS.md`, `GEMINI.md`, and `CLAUDE.md`.
   - Look for existing skills with overlapping responsibilities (such as a
     project-specific milestone planner or code reviewer). If one exists, tell
     the user and ask whether to keep the project-specific skill (workspace
     skills in `.agents/skills/` take priority over plugins on name collision)
     or replace it.
   - Confirm no plugin directory already claims `"name": "project-skills"`.
3. Check whether `ROADMAP.md` (or `roadmap.md`) already exists at the repo
   root.
4. Note the project's top-level directories, language/stack, and CI checks
   (`.github/workflows/`, `Makefile`, `package.json`, `Cargo.toml`,
   `pyproject.toml`, `go.mod`, etc.).

### Step 2: Add the plugin to the target project

Choose the integration method requested by the user. If the user did not
specify one, default to **Option A (Git submodule)** inside a Git repository:

- **Option A — Per-project Git submodule (default for shared repos):**
  - Prefer the HTTPS URL for public or team repos (clones cleanly without SSH
    keys), or the SSH URL (`git@github.com:sentrychris/project-skills.git`)
    when the repository already uses SSH submodules or the user specifies SSH:
    ```sh
    git submodule add https://github.com/sentrychris/project-skills.git .agents/plugins/project-skills
    ```
  - Note: CI build workflows do **not** need `submodules: true` unless CI
    explicitly inspects `.agents/`.
- **Option B — Per-project Git subtree (zero submodule setup on clone):**
  ```sh
  git subtree add --prefix .agents/plugins/project-skills https://github.com/sentrychris/project-skills.git main --squash
  ```
- **Option C — Machine-global plugin (applies to all projects on this host):**
  ```sh
  git clone https://github.com/sentrychris/project-skills.git ~/.gemini/config/plugins/project-skills
  ```
  *(On Windows PowerShell: `"$env:USERPROFILE\.gemini\config\plugins\project-skills"`.)*

### Step 3: Ensure `ROADMAP.md` exists and matches the contract

`plan-roadmap-milestone` requires a `ROADMAP.md` matching
[roadmap-contract.md](./skills/plan-roadmap-milestone/references/roadmap-contract.md):

- **If `ROADMAP.md` does not exist:**
  1. Start from [templates/ROADMAP.md](./templates/ROADMAP.md).
  2. Replace `<Project Name>` and the current release version with the target
     project's actual values from its `README.md` or manifest.
  3. Populate **Architecture Layers** from the target repository's real
     directory layout (or omit the section for single-package projects).
  4. If the user has already described initial goals or milestones, draft
     Milestone `## 1.` (and subsequent milestones) with `[ ]` checkboxes.
     Otherwise, ask the user for their initial Milestone 1 goals rather than
     committing placeholder text (`Initial Deliverable One`).
- **If `ROADMAP.md` already exists:**
  1. Audit it against `roadmap-contract.md` (numbered `## <n>.` headings and
     `[ ]` / `[~]` / `[x]` checkboxes).
  2. Never rewrite existing roadmap scope silently. If headings or checkboxes
     do not match the contract, propose the minimal structural edit and ask
     before modifying it.

### Step 4: Wire the target project's `AGENTS.md` (optional, recommended)

If the target repository has an `AGENTS.md` (or `GEMINI.md`) — or the user
wants one created — add a short pointer block so future sessions immediately
know the milestone workflow and verification commands:

```markdown
## Roadmap & Review Workflow

- Track prioritised milestones in [ROADMAP.md](ROADMAP.md) using numbered
  `## <n>.` sections and `[ ]` / `[~]` / `[x]` checkboxes.
- Plan and execute milestones with `/plan @ROADMAP.md <n>` (phased plan with
  approval gate, per-phase read-only review/fix/re-review loops, and final
  verification).
- Run standalone read-only reviews with `/review-changes`.
```

If the target project has no documented CI/verification commands in `AGENTS.md`
yet, include a short **Checks** snippet listing its actual format, lint,
type-check, and test commands so `plan-roadmap-milestone` can run them without
guessing.

If you added a Git submodule (Option A), also check whether the target repo's
`README.md` or `AGENTS.md` should note `git clone --recurse-submodules` (or
`git submodule update --init --recursive`) for contributors.

### Step 5: Verify the integration

Before finishing, verify:

1. `.agents/plugins/project-skills/plugin.json` exists and parses cleanly (for
   workspace installs) or `~/.gemini/config/plugins/project-skills/plugin.json`
   exists (for global installs).
2. Both bundled skills exist at
   `skills/plan-roadmap-milestone/SKILL.md` and `skills/review-changes/SKILL.md`.
3. `ROADMAP.md` exists, contains no `<Project Name>` / `Initial Deliverable`
   placeholders, and has at least one numbered `## 1.` milestone.
4. `git status --short` shows only the intended integration changes.
5. Do **not** commit or push the target repository's changes unless the user
   asked you to. Report what was added and show the user how to run
   `/plan @ROADMAP.md 1` and `/review-changes`.

---

## 2. Maintaining `project-skills` Itself

Follow these rules when editing files inside `project-skills`:

- **Keep it strictly project-agnostic.** Never hardcode language-specific
  toolchains, framework names, or repository-specific paths/docs inside skills
  or templates; rely on runtime project discovery instead.
- **Keep `plugin.json` valid.** Use only supported top-level Antigravity
  manifest fields (`name`, `displayName`, `description`, `logo`,
  `suggestedPrompts`, `version`, `author`, `homepage`, `repository`,
  `disabled`) — unknown fields are silently discarded.
- **Preserve progressive disclosure.** Keep each `SKILL.md` focused and move
  detailed schemas or rubrics into `references/`. Do not add an always-on
  `rules/AGENTS.md` inside the plugin unless there is a compelling reason for
  it to load on every turn in every consuming repo.
- **Preserve the read-only guarantee in `review-changes`.** Never weaken its
  prohibition on editing files or running mutating commands.
- **Keep consumer distribution clean.** Keep runtime plugin files (`plugin.json`,
  `LICENSE`, `README.md`, `assets/`, `skills/`, `templates/`) free of
  development-only references; files like `ROADMAP.md`, `.agents/skills.json`,
  and `.github/` belong to the `main` development branch only (to be excluded
  from the clean `dist` branch in Milestone 1).
- **Dogfood the roadmap workflow.** Track prioritised work for `project-skills`
  itself in [ROADMAP.md](./ROADMAP.md) (`.agents/skills.json` exposes `skills/`
  directly inside this workspace so `/plan @ROADMAP.md <n>` and
  `/review-changes` work natively here).
- **Verify links, assets, and frontmatter before committing.** Confirm
  `plugin.json` parses as JSON and its `logo` asset exists, `.agents/skills.json`
  parses as JSON, every `skills/<dir>/SKILL.md` has valid YAML frontmatter
  whose `name` matches `<dir>`, and every relative Markdown link resolves to an
  existing file.

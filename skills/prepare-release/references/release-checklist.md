# Release Preparation Discovery & Checklist

Reference guide for `prepare-release`.

## 1. Generic Release Context Discovery

Inspect only what exists in the target repository — never assume a specific
language, framework, or release tool:

| Signal | Where to look | What to extract |
|---|---|---|
| Project overlays (Tier 1) | `.agents/project-skills/config.md`, `release.md`, and (for Step 4.3 diff review) `review.md` (see [overlay-contract.md](../../configure-project-skills/references/overlay-contract.md)) | Custom roadmap path, canonical check commands, release branch/PR and tag policy, owned version/artefact mappings, required release-notes callouts, pre-tag/post-release companion hooks, and review lenses. |
| Release & contributor docs | `RELEASING.md`, `CONTRIBUTING.md`, `AGENTS.md`, `GEMINI.md`, `CLAUDE.md`, `README.md` | Release branch policy, tag format (`vX.Y.Z` vs `X.Y.Z`), commit/changelog conventions, required sign-offs or manual steps. |
| Release & CI automation | `.github/workflows/*.yml`, CI configs, `Makefile`, `justfile`, release scripts | Exact verification commands, what triggers automated builds/releases (tag push, release branch, manual dispatch), and whether CI updates lockfiles or artefacts. |
| Local project skills (Tier 1 companions / Tier 2 fallback) | `.agents/skills/*/SKILL.md`, `.agents/skills.json`, provider-specific skill directories (`.claude/skills/`, `.cursor/skills/`, `.codex/skills/`, `.gemini/skills/`, `.github/skills/`), legacy `.agent/` / `_agents/`, workspace plugins under `.agents/plugins/` (excluding `project-skills` itself and installed copies of its bundled skills) | Repo-specific staging, audit, binary signing, site-sync, or post-release verification workflows to include in the checklist (formalise into overlays with [configure-project-skills](../../configure-project-skills/SKILL.md)). |
| Version-bearing files | Root and workspace manifests, plugin/extension manifests, version headers/constants, lockfiles owned by the target project/package | All owned files declaring the current version so bumps stay consistent. Exclude installed plugins (`.agents/plugins/`), installed third-party skill packages, Git submodules, vendored dependencies, and test fixtures unless releasing that embedded component itself; distinguish lockstep vs independently versioned monorepos. |
| Changelog | `CHANGELOG.md` (or `HISTORY.md`, `RELEASES.md`) | Existing heading format, date format, link-comparison footer style, and tone to match verbatim. |
| Roadmap | Resolved via [overlay-contract.md](../../configure-project-skills/references/overlay-contract.md) (explicit `@<path>`, `.agents/project-skills/config.md`, or root `ROADMAP.md` / `roadmap.md`) | Completed or in-progress milestone items (`[~]` / `[ ]`), header release version, and status labels matching [roadmap-contract.md](../../plan-roadmap-milestone/references/roadmap-contract.md). |
| Git history & tags | `git rev-parse --verify HEAD`, `git rev-parse --is-shallow-repository`, `git -c versionsort.suffix=- tag --merged HEAD --sort=-v:refname`, `git log --oneline <base>..HEAD` (or `git log --oneline HEAD` for an untagged first release) | Reachable previous release tag (filtered to the project/package's release-tag pattern), tag prefix, shallow/detached state, and factual evidence for every release note item. |

## 2. Versioning Decision Guide

Always honour the repository's existing versioning scheme (for example CalVer or
custom schemes) if it does not use Semantic Versioning. For SemVer repositories:

| Change profile since previous release | Post-`1.0.0` bump | Pre-`1.0.0` (`0.x.y`) guidance |
|---|---|---|
| Breaking API, CLI, config, schema, or contract changes | **MAJOR** (`X+1.0.0`) | Usually **MINOR** (`0.Y+1.0`) unless the project is cutting `1.0.0`; confirm with the user. |
| New backwards-compatible capabilities, skills, endpoints, or milestones | **MINOR** (`X.Y+1.0`) | **MINOR** (`0.Y+1.0`) or **PATCH** (`0.Y.Z+1`) per repo history. |
| Backwards-compatible bug fixes, security patches, docs, or internal maintenance | **PATCH** (`X.Y.Z+1`) | **PATCH** (`0.Y.Z+1`). |

If the version bump is ambiguous (for example, a pre-`1.0.0` breaking change or
a first `1.0.0` release), recommend one option with rationale and confirm with
the user before editing files.

## 3. Release Notes & Changelog Rubric

If the repository already has a changelog (`CHANGELOG.md`, `HISTORY.md`, or
`RELEASES.md`), match its structure and headings exactly. Otherwise use this
concise Keep a Changelog-aligned template (matching the repository's own
version prefix — for example `X.Y.Z` if it omits a leading `v` — and omitting
empty sections):

```markdown
## vX.Y.Z — YYYY-MM-DD

### Breaking Changes
- **<Area>**: <what changed and the concrete migration/upgrade step>.

### Added
- **<Capability>**: <user-visible behaviour grounded in commits/milestones>.

### Changed
- **<Area>**: <behavioural improvement or refinement>.

### Fixed
- **<Area>**: <bug fixed and user-visible impact>.

### Removed
- **<Area>**: <deprecated or removed feature>.
```

### Grounding & Copy Rules

- **Factual only:** Every bullet must correspond to actual commits, diffs, or
  verified milestone items in `<base>..HEAD` (or full `HEAD` history on a first
  release). Never invent metrics, fixes, or unshipped scope.
- **User-facing first:** Summarise what changed for users or consumers rather
  than dumping raw commit subjects; collapse repetitive fixup commits into one
  clear entry.
- **Breaking changes at the top:** Surface breaking changes, deprecations, and
  required migration steps prominently before regular changes.
- **Match repository spelling & tone:** Preserve the repository's existing
  spelling (for example British vs US English) and concise technical tone.
- **Optional human-readability polish:** Repositories may apply the bundled
  [content-formatting](../../content-formatting/SKILL.md) skill (directly or
  via `.agents/project-skills/release.md`) so user-facing release notes and
  changelog bullets stay scannable and free of internal symbol leakage while
  remaining strictly grounded in Git history.

## 4. Pre-Tag & Post-Release Checklist Template

Tailor this checklist to the repository's discovered workflows, omitting
irrelevant lines and adding any discovered local release/sync skills:

```markdown
### Pre-Tag Readiness
- [ ] Active branch matches the repository's release branch convention (not detached `HEAD`).
- [ ] Working tree contains only the intended release-prep changes (`git status --short`).
- [ ] Version updated consistently across all owned version-bearing files for the target project/package (and lockfiles refreshed if required).
- [ ] Resolved roadmap file (`ROADMAP.md` or configured path) updated (release header, verified items flipped to `[x]`, and — only if all items in a milestone are `[x]` — shipped milestone annotated and next milestone promoted) — *if applicable*.
- [ ] Changelog (`CHANGELOG.md` / `HISTORY.md` / `RELEASES.md`) updated — *if applicable*.
- [ ] Full verification / CI suite (and any pre-tag companion checks from `.agents/project-skills/release.md` or Tier-2 discovery) passes locally with zero errors.
- [ ] Read-only diff review (`review-changes`, with applicable review overlays and triggered companion audit skills) returned `APPROVE`.
- [ ] Target tag (`<tag>`) verified absent locally (`git tag -l "<tag>"`) and on the release remote (`git ls-remote --tags <remote> "refs/tags/<tag>"`; manually confirm if checked offline).

### Release & Post-Release Steps (Run Only When Ready)
- [ ] Commit release-prep changes using the repository's commit convention.
- [ ] Create the release tag using the repository's tag format (for example `git tag -a <tag> -m "<tag>"`).
- [ ] Push branch and tag to the remote (triggering automated release workflows if configured).
- [ ] Verify release/publish CI workflows succeed and any published artefacts or release notes are live.
- [ ] Run any post-release or downstream sync companion hooks from `.agents/project-skills/release.md` (or Tier-2 discovery) — *if applicable*.
```

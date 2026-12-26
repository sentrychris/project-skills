# Project Release Overlay

Loaded on demand by `prepare-release`. `prepare-release` keeps its approval gate and **never** commits, tags, publishes, or pushes unless explicitly asked.

## Release Branch & Tag Policy

- **Release flow:** `<e.g. merge feature/integration branch into release branch, then tag vX.Y.Z>`
- **Tag format:** `<vX.Y.Z or X.Y.Z>`
- **Skip-CI / docs-only convention:** `<Optional commit marker or "None">`

## Owned Version Files & Artefacts

- **Version-bearing files:** `<manifest, lockfile refresh command, version constants, ROADMAP.md>`
- **Release artefacts (optional):**

| Build output | Published asset / package name |
|---|---|
| `<build/output-path>` | `<published-artefact-name>` |

## Required Release Notes Callouts

- `<Recurring upgrade, migration, configuration, or breaking-change notice to include when applicable>`

## Companion Release Hooks

### Pre-Tag Checks
- **When `<condition>` applies:** Follow `.agents/skills/<pre-release-skill>/SKILL.md` (or a plugin-bundled or machine-global skill by name, such as `content-formatting` for user-facing release-notes clarity).

### Post-Release Steps (Run Only After Tag / Release Publish)
- **When `<condition>` applies:** Follow `.agents/skills/<post-release-skill>/SKILL.md` (or a plugin-bundled or machine-global skill `<post-release-skill>` by name for deployment, packaging, or downstream sync).

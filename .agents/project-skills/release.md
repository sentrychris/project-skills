# Project Release Overlay

Loaded on demand by `prepare-release`. `prepare-release` keeps its approval gate and **never** commits, tags, publishes, or pushes unless explicitly asked.

## Release Branch & Tag Policy

- **Release flow:** Commit completed milestone work on `main`, commit `release: prepare vX.Y.Z` on `main`, create annotated tag `vX.Y.Z`, push `main` and `vX.Y.Z` to `origin`, and publish GitHub Release `vX.Y.Z`. Pushes to `main` automatically run `.github/workflows/validate.yml` and `.github/workflows/publish-dist.yml`.
- **Tag format:** `vX.Y.Z` (SemVer with leading `v`)
- **Skip-CI / docs-only convention:** None (`.github/workflows/publish-dist.yml` skips empty `dist` commits automatically when only dev files change)

## Owned Version Files & Artefacts

- **Version-bearing files:** `plugin.json` (`version`), `.claude-plugin/plugin.json` (`version`), `.claude-plugin/marketplace.json` (`metadata.version` and `plugins[0].version`), `gemini-extension.json` (`version`), `.cursor-plugin/plugin.json` (`version`), `site/index.html` (`version-pill` badge), `site/assets/og-card.png` (`vX.Y.Z` badge and skill count), `ROADMAP.md` (header `current release` version and shipped milestone status annotations), `CHANGELOG.md` (Keep a Changelog release heading and comparison links)
- **Consumer distribution payload:** Assembled automatically onto the `dist` branch by `.github/workflows/publish-dist.yml` from `DIST_ALLOWLIST_TYPES` in `scripts/validate.mjs` (`.claude-plugin/`, `.cursor-plugin/`, `gemini-extension.json`, `plugin.json`, `LICENSE`, `README.md`, `assets/`, `skills/`, `templates/`).

## Required Release Notes Callouts

- Call out newly added, renamed, or retired bundled skills, new or updated provider manifests and supported client integrations, new templates shipped on `dist`, and any breaking or additive changes to `.agents/project-skills/` overlays or `ROADMAP.md` contracts.

## Companion Release Hooks

### Pre-Tag Checks
- **When drafting release notes and `CHANGELOG.md` entries (Step 3):** Apply `skills/content-formatting/SKILL.md` so bullets stay scannable, user-facing, and free of internal helper names while remaining strictly grounded in Git history.

### Post-Release Steps (Run Only After Tag / Release Publish)
- **After pushing `main` and `vX.Y.Z`:** Confirm `.github/workflows/validate.yml`, `.github/workflows/publish-dist.yml`, and (when `site/` changed) `.github/workflows/deploy-pages.yml` succeed on GitHub Actions and verify the updated `dist` branch contains only the allowlisted consumer payload.

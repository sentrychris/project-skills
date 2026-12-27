# Project Skills Configuration

Repository-wide settings for dogfooding `project-skills` on `main` (this file lives under `.agents/` and is excluded from the clean `dist` branch).

## Roadmap

- **Path:** `ROADMAP.md`

## Branch & Git Conventions

- **Default branch:** `main`
- **Release branch:** `main` (`dist` is published automatically by `.github/workflows/publish-dist.yml`)
- **Commit convention:** Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`, `release: prepare vX.Y.Z`)

## Canonical Verification Commands

```text
node --test scripts/*.test.mjs
node scripts/validate.mjs
node scripts/build-dist.mjs --out "$TMP_DIST" && node scripts/validate.mjs --root "$TMP_DIST" --dist
```

*(Requires Node.js 22+ with zero external dependencies; see `AGENTS.md` for OS-specific temporary-directory wrappers.)*

## Repository Conventions

- **Primary agent & contributor docs:** `AGENTS.md`, `ROADMAP.md`, `README.md`, `CHANGELOG.md`
- **Spelling & copy style:** British English (`initialise`, `customise`, `licence`, `prioritised`, `normalise`). Apply `skills/content-formatting/SKILL.md` to human-facing docs (`README.md`, `CHANGELOG.md`, and manifest `description` fields across `plugin.json`, `.claude-plugin/`, `gemini-extension.json`, and `.cursor-plugin/`), and keep agent-facing contract files (`skills/*/SKILL.md`, `skills/*/references/*.md`, `AGENTS.md`, `.agents/project-skills/*.md`) exact and concise.

# Project Milestone Planning Overlay

Loaded on demand by `plan-roadmap-milestone` when planning and executing milestones in `ROADMAP.md`. `plan-roadmap-milestone` keeps its approval gate, per-phase read-only review/fix/re-review loops, final holistic review, and prohibition on committing or pushing unless explicitly asked.

## Architecture Layer Mapping

| Target layer | Paths | Reference docs / companion skills |
|---|---|---|
| `manifest` | `plugin.json`, `.claude-plugin/`, `.cursor-plugin/`, `gemini-extension.json`, `assets/` | `AGENTS.md` (Section 2) |
| `skills` | `skills/` | `AGENTS.md`, `skills/configure-project-skills/references/overlay-contract.md` |
| `templates` | `templates/` | `skills/plan-roadmap-milestone/references/roadmap-contract.md`, `skills/configure-project-skills/references/overlay-contract.md` |
| `docs` | `README.md`, `AGENTS.md`, `ROADMAP.md`, `CHANGELOG.md` | `skills/content-formatting/SKILL.md` (human-facing `README.md` and `CHANGELOG.md` only) |
| `ci` | `.github/workflows/`, `scripts/` | `AGENTS.md` (Checks), `scripts/validate.mjs` |

## Planning Constraints & Invariants

- Keep all consumer `dist` files (`.claude-plugin/`, `.cursor-plugin/`, `gemini-extension.json`, `plugin.json`, `LICENSE`, `README.md`, `assets/`, `skills/`, `templates/`) strictly project-agnostic and free of relative links to dev-only files.
- Keep all provider manifests in exact metadata/version parity with `plugin.json`, keep root `templates/` synced with bundled `skills/*/assets/` templates, and keep every relative Markdown link inside `skills/` contained within `skills/`.
- Whenever adding, renaming, or retiring a bundled skill, update `README.md`, `AGENTS.md` (onboarding verification checklist and workflow pointers), manifest `description` fields across all provider manifests, `skills/configure-project-skills/references/overlay-contract.md` (exact-name collision and Tier-2 exclusion lists), `skills/configure-project-skills/SKILL.md`, `.agents/project-skills/review.md` (core safety contracts), and `scripts/validate.test.mjs` / `scripts/build-dist.test.mjs` (live `main` and `dist` payload assertions) within the milestone.
- Keep `.agents/project-skills/` overlays compliant with the Overlay Audit Rubric in `skills/configure-project-skills/references/overlay-contract.md` (zero placeholders, exact verified paths, no safety-contract conflicts).

## Verification Hooks

### Per-Phase Checks
- Run `node --test scripts/*.test.mjs`, `node scripts/validate.mjs`, and a dry-run `dist` build plus `node scripts/validate.mjs --root ... --dist`.

### Milestone-End & Conditional QA Hooks
- **When `README.md`, `CHANGELOG.md`, or manifest `description` fields (`plugin.json`, `.claude-plugin/`, `gemini-extension.json`, `.cursor-plugin/`) change:** Pass `.agents/project-skills/config.md`, `.agents/project-skills/review.md`, and `skills/content-formatting/SKILL.md` into the final holistic read-only review subagent.
- **Before final milestone sign-off:** Run the full verification suite declared in `.agents/project-skills/config.md` and confirm `.agents/` and all dev-only files stay excluded from the assembled `dist` payload.

# Project Review Overlay

Loaded on demand by `review-changes` (and passed to read-only review subagents) when dogfooding on `main`. `review-changes` remains strictly **read-only** and owns the `APPROVE | CHANGES REQUESTED` verdict and **Blockers / Warnings / Suggestions / Nits** rubric.

## Domain Review Lenses

See `AGENTS.md` (Section 2) for full maintenance guidelines. Focus reviews on these repository invariants:

### `skills/` & `templates/`
- Keep every skill, reference guide, and starter template strictly project-agnostic — no brand names, product-specific examples, hardcoded languages/frameworks, or repository-specific paths.
- Preserve all core safety contracts (`review-changes` read-only sandbox, `init-roadmap` no-silent-overwrite, `plan-roadmap-milestone` approval gate and per-phase read-only review loops, `prepare-release` approval gate and no-unasked commit/tag/publish/push, `configure-project-skills` approval gate, `content-formatting` scope guardrails, and `ship-milestones` explicit-invocation, read-only pre-flight gate, protected-branch guard, mandatory review loops, post-CI tagging order, and hard-stop circuit breakers).
- Keep every relative Markdown link inside runtime files (`README.md`, `skills/`, `templates/`) resolving cleanly inside both `main` and `dist` (no relative links to dev-only files such as `AGENTS.md`, `ROADMAP.md`, `CHANGELOG.md`, `.agents/`, or `scripts/`), keep every relative link inside `skills/` contained within `skills/`, and keep root `templates/` synced with bundled `skills/*/assets/`.

### Provider Manifests & `assets/`
- Keep `plugin.json` strictly within Antigravity's supported top-level fields (`ALLOWED_MANIFEST_FIELDS` in `scripts/validate.mjs`), keep `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, `gemini-extension.json`, and `.cursor-plugin/plugin.json` compliant with their provider schemas and in metadata/version parity with `plugin.json`, and keep `assets/logo.svg` square and valid.

### `scripts/` & `.github/workflows/`
- Keep validation and `dist` scripts zero-dependency (Node.js 22+ built-ins only) with strict path-traversal and symlink guards.
- Ensure `DIST_ALLOWLIST_TYPES` includes all consumer manifests/assets/skills/templates (`.claude-plugin`, `.cursor-plugin`, `gemini-extension.json`, `plugin.json`, `LICENSE`, `README.md`, `assets`, `skills`, `templates`) while excluding all dev-only files (`.agents/`, `AGENTS.md`, `ROADMAP.md`, `CHANGELOG.md`, `.github/`, `.gitignore`, `scripts/`).

## Conditional Companion Skills

When the diff touches matching human-facing files, apply the companion skill strictly in **Read-Only Audit Mode** (never modify files or execute validation, test, lint, build, or mutating commands during review):

| When diff touches | Companion skill | Read-only focus |
|---|---|---|
| `README.md`, `CHANGELOG.md`, `plugin.json`, `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, `gemini-extension.json`, `.cursor-plugin/plugin.json` (`description` fields) | `skills/content-formatting/SKILL.md` | Apply `skills/content-formatting/references/clarity-and-rewrites.md` §3: scan for 35+ word multi-clause sentences, stacked noun compounds, internal symbol leakage, and factual or link regressions without escalating pure stylistic preferences to Blocker or Warning. |

## Domain Verification Gaps to Flag

Report these under **Verification Gaps** whenever relevant files change (do not execute them inside `review-changes`):

- `node --test scripts/*.test.mjs`
- `node scripts/validate.mjs`
- Dry-run consumer `dist` build (`node scripts/build-dist.mjs --out ...`) followed by `node scripts/validate.mjs --root ... --dist`

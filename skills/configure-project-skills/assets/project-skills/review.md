# Project Review Overlay

Loaded on demand by `review-changes` (and passed to read-only review subagents). `review-changes` remains strictly **read-only** and owns the verdict (`APPROVE | CHANGES REQUESTED`) and **Blockers / Warnings / Suggestions / Nits** rubric.

## Domain Review Lenses

Reference `AGENTS.md` or architecture docs rather than duplicating long guides; list only high-signal invariants reviewers must verify against touched code.

### `<Subsystem or Layer A>`
- `<Critical correctness, concurrency, resource, or API invariant to verify>`
- `<Forbidden pattern or boundary requirement>`

### `<Subsystem or Layer B>`
- `<Critical UI, storage, security, or cross-platform invariant to verify>`

## Conditional Companion Skills

When the diff touches matching paths or areas, also read and apply the companion skill's **read-only** inspection checklists (never execute build, test, format, or mutating commands during review). Reference repo-local skills by relative path and plugin-bundled (such as `content-formatting` for human-facing docs/copy) or machine-global skills by skill name:

| When diff touches | Companion skill | Read-only focus |
|---|---|---|
| `<path-or-subsystem-glob>` | `.agents/skills/<audit-skill>/SKILL.md` | `<Checklist sections or trust boundaries to inspect>` |

## Domain Verification Gaps to Flag

Report these under **Verification Gaps** whenever relevant areas change (do not run them inside `review-changes`):

- `<Live, hardware, UI, or environment-specific check required after changes to subsystem A>`
- `<Targeted regression or integration check required after changes to subsystem B>`

# Project Milestone Planning Overlay

Loaded on demand by `plan-roadmap-milestone` when scoping phases, mapping architecture layers, and defining phase vs milestone verification steps (and optionally consulted by `init-roadmap` Mode A when populating **Architecture Layers**). `plan-roadmap-milestone` keeps its approval gate, per-phase read-only review/fix/re-review loops, final holistic review, and prohibition on committing or pushing unless explicitly asked.

## Architecture Layer Mapping

| Target layer | Paths | Reference docs / companion skills |
|---|---|---|
| `<layer-a>` | `<src/layer-a/>` | `<docs/ARCHITECTURE.md>`, `.agents/skills/<layer-skill>/SKILL.md` |
| `<layer-b>` | `<src/layer-b/>` | `<docs/DESIGN.md>` |

## Planning Constraints & Invariants

- `<Cross-cutting architectural, backwards-compatibility, or state-migration constraint to account for in every phase plan>`
- `<Documentation or contract files that must be updated in the same phase when behaviour changes>`

## Verification Hooks

### Per-Phase Checks
- `<Fast automated format, lint, type-check, and targeted test commands run after each phase>`

### Milestone-End & Conditional QA Hooks
- **When `<condition or layer>` changes:** Run `.agents/skills/<qa-skill>/SKILL.md` (or `<verification command>`).
- **Before final milestone sign-off:** Run the full verification suite declared in `.agents/project-skills/config.md` (or repository CI workflows).

# Roadmap Contract Audit Checklist

Reference rubric and report format for `init-roadmap`.

## 1. Contract Violations (Must Fix for Reliable Milestone Execution)

Check every item below against the target roadmap file (ignoring content inside
fenced code blocks):

| Check | Requirement | Why it matters |
|---|---|---|
| **Status Legend** | Documents `[ ]` (Planned), `[~]` (In Progress), and `[x]` (Shipped). | Keeps checkbox transitions unambiguous across sessions and contributors. |
| **Numbered Milestones** | At least one level-2 numbered milestone heading with an unambiguous, non-duplicate milestone number (`## 1. Title` or accepted minor variants such as `## Milestone 1: Title`). Newly scaffolded roadmaps in Mode A must start at `## 1.` in strictly sequential order (`1, 2, ...`). | `/plan-roadmap-milestone <n>` resolves milestones directly by `<n>`. |
| **Actionable Checkboxes** | Every milestone section contains at least one checkbox bullet (`` - `[ ]` ``, `` - `[~]` ``, `` - `[x]` ``, or bare `- [ ]`, `- [~]`, `- [x]`). | Tracks granular progress inside each milestone cleanly. |
| **No Template Placeholders** | Zero unfilled starter strings (`<Project Name>`, `Initial Deliverable One`, `Initial Deliverable Two`, `Follow-up Deliverable`). | Prevents planning against dummy boilerplate. |
| **Valid Relative Links** | Every relative Markdown link (outside fenced code blocks and inline code spans, after stripping `#fragment`/`?query` suffixes) resolves to an existing **file or directory** inside the repository with exact casing, and uses portable forward-slash relative paths (no absolute paths, `file://` URIs, Windows drive letters, or repo-escaping `../` targets). | Avoids broken or machine-local context references during planning. |

Minor stylistic variations allowed by
[roadmap-contract.md](../../plan-roadmap-milestone/references/roadmap-contract.md)
(such as `## Milestone 1: ...` headings, omitting the optional **Architecture
Layers** section, omitting `Target layers` on items, or using bare `- [ ]`
checkboxes) are **not** contract violations — do not flag them as errors or
churn formatting unnecessarily.

## 2. Advisory Hygiene Checks (Non-Blocking)

Flag only genuine discrepancies observed directly in the repository:

1. **Heading status vs checkbox state:**
   - A milestone labelled `*(Shipped)*` still has `[ ]` or `[~]` items.
   - A milestone labelled `*(Next Up)*` or `*(Planned)*` already has all items
     marked `[x]`.
   - Multiple milestones are labelled `*(Next Up)*` simultaneously.
2. **Non-sequential or non-1 milestone numbering on existing roadmaps:**
   - Existing roadmaps that archived earlier milestones (for example starting
     at `## 4.`) or skipped a retired number remain contract-valid as long as
     every milestone number is unique and unambiguous. Note any gaps as
     advisory only — **never** renumber historical milestones without explicit
     user approval, as external issues or commits may reference them.
3. **Release header drift:**
   - If present, the header `current release: **vX.Y.Z**` lags behind the
     repository's latest release tag or primary manifest version.
4. **Architecture Layers drift:**
   - A path cited under **Architecture Layers** (for example `web/` or
     `scripts/`) does not exist in the repository.
5. **Scope clarity:**
   - An open milestone item (`[ ]` or `[~]`) has only a bare title with no
     scope or acceptance criteria, making it ambiguous to plan cleanly.
6. **Overlay config alignment:**
   - `.agents/project-skills/config.md` exists and declares a roadmap path that
     differs from the audited target path, or a non-root roadmap is audited
     without `config.md` recording it (per
     [overlay-contract.md](../../configure-project-skills/references/overlay-contract.md);
     suggest aligning via
     [configure-project-skills](../../configure-project-skills/SKILL.md)).

## 3. Minimal-Edit Alignment Principles

When proposing edits to fix a `NEEDS ALIGNMENT` roadmap:

- **Preserve author intent:** Never delete, merge, split, reprioritise, or
  renumber historical deliverables without explicit instruction.
- **Minimal diff:** Only add or adjust the structural elements needed to satisfy
  the contract (for example, adding a Status Legend, numbering unnumbered
  milestone headings, or adding checkboxes to plain bullets).
- **Explicit sign-off:** Show the proposed structural changes clearly and wait
  for user approval before editing the file.

## 4. Audit Report Template

```markdown
## Roadmap Audit: PASS | NEEDS ALIGNMENT

**Target:** `<path/to/ROADMAP.md>`

### Contract Violations
- **<check>**: <exact location and issue>.
  - **Proposed fix:** <minimal structural edit preserving existing scope>.

### Advisory Hygiene
- **<check>**: <observed discrepancy — or "None noted.">

### Next Step
- <If PASS with open milestones: confirm readiness for `/plan-roadmap-milestone <n>` (or `/plan @<path> <n>` where supported, citing the next open milestone), and offer to apply any Advisory Hygiene improvements only if requested.>
- <If PASS with all milestones already `[x]`: note that no open milestones remain and offer to draft a new milestone when ready.>
- <If NEEDS ALIGNMENT: ask for approval to apply the proposed structural fixes above.>
```

- Write `None.` under **Contract Violations** when the verdict is `PASS`.
- Use `PASS` only when there are **zero Contract Violations**.

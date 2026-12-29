# Project Skills Configuration

Optional shared settings for `.agents/project-skills/` read by `init-roadmap`, `plan-roadmap-milestone`, `review-changes`, `prepare-release`, `content-formatting`, and `ship-milestones`. Remove any section that matches repository defaults.

## Roadmap

- **Path:** `<ROADMAP.md or docs/ROADMAP.md>`

## Branch & Git Conventions

- **Default branch:** `<main or develop>`
- **Release branch:** `<main>`
- **Integration branch (optional):** `<develop or integration branch for batch delivery>`
- **Commit convention:** `<e.g. Conventional Commits or concise imperative summary>`

## Canonical Verification Commands

```text
<format check command>
<lint command>
<type-check command>
<test command>
<build command>
```

## CI Watch & Status Commands (Optional)

Declarative, strictly **read-only** commands consulted by `ship-milestones` during pre-flight and post-push CI watching (remove this section if unused; overlays never auto-enable unattended execution, pushes, or tags):

- **Watch / status command:** `<read-only CI watch command>` *(may use runtime tokens such as `<branch>`, `<sha>`, or `<run-id>`)*
- **Failed-log command:** `<read-only CI failed-log command>` *(may use runtime tokens such as `<run-id>`)*

## Repository Conventions

- **Primary agent & contributor docs:** `<AGENTS.md, CONTRIBUTING.md, docs/ARCHITECTURE.md>`
- **Spelling & copy style:** `<e.g. British English or US English; concise technical tone>`

---
name: content-formatting
description: >-
  Write, rewrite, or audit human-facing documentation, READMEs, release notes,
  changelogs, guides, and product copy for effortless reading. Applies
  psycholinguistic clarity principles, removes engineering context leakage and
  walls of text, separates scannable overviews from deeper guides, and preserves
  factual accuracy and safety boundaries. Use whenever the user runs
  `/content-formatting` or asks to draft, polish, or audit human-facing docs,
  release notes, or product pages.
---

# Content Formatting & Human-Readable Writing

Humans scan before they read, and dense walls of compressed prose create
immediate cognitive friction. Use this skill whenever you write, rewrite, or
audit human-facing product copy, `README.md` overviews, user guides, release
notes, or changelogs so readers grasp what matters quickly and accurately.

Read [references/clarity-and-rewrites.md](./references/clarity-and-rewrites.md)
for the psycholinguistic summary (`arXiv:2610.29162`), generic before/after
rewrite examples, and the read-only audit severity mapping for `review-changes`.

## Scope & Core Safeguards

- **Target human-facing surfaces only.** Apply this skill to `README.md`, user
  guides, onboarding docs, release notes, `CHANGELOG.md`, landing or product
  pages, portfolio summaries, and UI or error copy.
- **Do not dilute operational specs or agent contracts.** Never rewrite
  agent-facing instruction files (`SKILL.md`, `AGENTS.md`, `GEMINI.md`,
  `CLAUDE.md`, `.agents/project-skills/*.md`, reference rubrics), formal
  API/protocol specifications, schemas, or legal/licence texts into casual
  marketing prose unless the user explicitly asks. Those files prioritise
  unambiguous edge-case precision and compact structure over conversational
  warmth.
- **Preserve factual accuracy and safety notices.** Simplifying wording must
  never invent capabilities, hide breaking changes, omit prerequisites, drop
  security/safety warnings, or break commands, flags, or links.
- **Honour read-only boundaries when auditing.** When invoked in audit-only
  mode or triggered as a companion skill by
  [review-changes](../review-changes/SKILL.md), stay strictly **read-only** —
  never edit files or run build, test, format, lint, link-check, or mutating
  commands. `review-changes`'s `APPROVE | CHANGES REQUESTED` verdict and
  four-tier rubric remain authoritative (see
  [references/clarity-and-rewrites.md](./references/clarity-and-rewrites.md)).
- **Stay strictly project-agnostic.** Discover the repository's own spelling
  convention (for example British vs US English), audience, terminology, and
  verification commands from `.agents/project-skills/config.md`, `AGENTS.md`,
  or existing docs rather than imposing a fixed house style or web framework.
- **Do not commit or push** changes unless the user explicitly asks.

## Modes

- **Author / Rewrite Mode (default):** Draft or edit targeted human-facing
  files, preserving existing structure, valid links, and factual claims, then
  run the verification checklist below.
- **Read-Only Audit Mode:** Used when the user asks to audit/review copy or
  when triggered by [review-changes](../review-changes/SKILL.md). Inspect the
  touched human-facing text without modifying files and report concrete,
  actionable rewrites or observations.

## 1. Separate Scannable Overviews from Deeper Guides

Never bolt every new feature, flag, or troubleshooting step onto a top-level
overview or landing card until it turns into a 300-word wall. Split content
into two clear layers:

- **Entry layer (scannable & outcome-led):** `README.md` intros, feature
  tables, release highlights, and product/landing cards should explain what the
  project does for the reader in plain language so each block scans in seconds.
- **Reference / guide layer (practical depth):** Move step-by-step setup,
  configuration reference, CLI flag matrices, architecture deep dives, and
  troubleshooting into dedicated guide sections or docs files — and apply the
  same clarity rules inside every guide.

## 2. Psycholinguistic Clarity Rules (`arXiv:2610.29162`)

LLMs optimised for code, maths, and brevity pack maximum information into
minimum tokens, creating measurable reading difficulty for humans (Clark,
Martin, & Mahowald, 2026). Counter those habits deliberately:

1. **Spread information evenly (Uniform Information Density):** Give each idea
   its own short sentence or bullet instead of cramming four clauses and two
   parenthetical lists into a single 50-word sentence. Keep helpful connecting
   words (`that`, `which`, `so you can`, `when you need to`).
2. **Unpack stacked noun compounds (3+ nouns in a row):** Break dense stacks
   like *"zero-copy hardware video pipeline"* or *"approval-gated structural
   alignment workflow"* into plain verb or prepositional phrases (*"encodes
   video on your graphics card"* or *"checks your roadmap and asks before
   making structural edits"*).
3. **Keep syntactic dependencies short:** Place the subject close to its main
   verb. Aim for roughly **10–20 words per sentence** and **1–3 sentences per
   paragraph** in prose.
4. **Use concrete subjects and plain active verbs:** Prefer *"You can..."*,
   *"The CLI checks..."*, or *"[Project] validates..."* over abstract inanimate
   subjects performing metaphorical actions (*"guardrails clamp"*, *"this
   asymmetry bites"*, *"the pipeline swallows"*).
5. **Avoid denominal verbs and compressed jargon:** Use everyday verbs
   (`group`, `save straight to`, `fill in`, `lock`, `check`, `hide`) instead of
   compressed engineering verbs (`coalesce`, `mux`, `parameterise`,
   `fan-out`, `occlude`, `fail-closed`) unless the exact term is an actionable
   domain concept for the reader.
6. **Keep overt relativisers (`that` / `which`):** Prefer *"the files that the
   command writes"* over reduced object relative clauses that force readers to
   backtrack.

Match the target repository's spelling and voice conventions discovered from
its existing docs or `.agents/project-skills/config.md`.

## 3. Eliminate Engineering & Prompt Context Leakage

Readers of overviews, release notes, and product pages care about outcomes and
what they need to do — not internal implementation plumbing.

- **Strip from top-level human copy:** Internal function or helper names,
  private module paths, wire opcodes, raw status codes, lists of internal
  primitives, complexity notation (`O(1)`), and low-level flags users do not
  need upfront.
- **Keep technical terms only when readers act on them:** Keep commands,
  configuration keys, filenames, protocol names, or version constraints that a
  user actually types, installs, or evaluates — and explain their effect in
  plain words.
- **Keep short summaries crisp:** Package/plugin descriptions and
  `<meta name="description">` tags should read as 1–2 plain sentences (~120–160
  characters where a meta limit applies), never a stacked comma list of nouns.

## 4. Practical Density Budgets

Use these budgets as flexible guardrails (adapt when a repository defines its
own stricter limits in `.agents/project-skills/config.md` or style docs):

| Surface | Target Budget | Structure |
| :--- | :--- | :--- |
| Short metadata / `<meta description>` | ~120–160 chars | 1–2 plain sentences |
| README intro / lead summary | 1–3 short sentences | What it does, who it helps, why it matters |
| Table cells & roadmap/release summaries | ≤ 25–45 words | 1–2 crisp sentences on user impact |
| Feature or security cards | ≤ 45–55 words | 2 short sentences per card |
| Changelog / release-note bullets | ≤ 30–50 words / bullet | Bold topic + plain user-facing change (split complex changes into sub-bullets) |
| Install / download cards | ≤ 100–120 words | 1-sentence intro + 3–5 short bullets or commands |
| Screenshot / diagram captions | ≤ 20–30 words | 1 crisp sentence explaining what is shown |
| Deep how-to guides | ~200–350 words / section | Short intro, numbered steps, concise tables, copyable snippets |

## 5. Composition with Other Workflows

See [overlay-contract.md](../configure-project-skills/references/overlay-contract.md)
for wiring companion skills cleanly under `.agents/project-skills/` and for
safety-contract precedence rules:

- **With [review-changes](../review-changes/SKILL.md):** Repositories can wire
  `content-formatting` (or its repo-local path when dogfooding) into
  `.agents/project-skills/review.md` for paths like `README.md`, `CHANGELOG.md`,
  `docs/**`, or landing pages. `review-changes`'s strict read-only contract,
  `APPROVE | CHANGES REQUESTED` verdict, and four-tier severity rubric always
  remain authoritative (see
  [references/clarity-and-rewrites.md](./references/clarity-and-rewrites.md)).
- **With [prepare-release](../prepare-release/SKILL.md):** Repositories can
  reference `content-formatting` in `.agents/project-skills/release.md` so
  draft release notes and changelog entries stay scannable, user-facing, and
  free of internal function-name leakage while remaining strictly grounded in
  Git history. `prepare-release`'s approval gate, post-edit verification and
  review loop, and prohibition on committing, tagging, publishing, or pushing
  unless explicitly asked always remain authoritative.

## 6. Verification Checklist

Before finishing edits (or when auditing read-only):

1. **Scope check:** Confirm only human-facing copy was edited and no
   agent-facing contracts, specs, or safety caveats were weakened.
2. **Leakage & jargon scan:** Check for leaked internal symbol names, stacked
   noun compounds (3+ nouns), denominal verbs, or unnecessary plumbing.
3. **Density & rhythm scan:** Break up 35+ word multi-clause sentences and
   oversized bullets so every section scans effortlessly.
4. **Factual & link integrity:** Confirm every command, filename, version,
   behavioural claim, and relative Markdown link remains accurate.
5. **Repository checks:** In Author / Rewrite Mode, run the repository's own
   relevant checks (link validation, lint, docs build, or tests discovered from
   `.agents/project-skills/config.md` or CI). In Read-Only Audit Mode, do not
   execute any of those checks (build, test, format, lint, link-check, or
   mutating commands) — record all unrun checks under **Verification Gaps**.

# Psycholinguistic Clarity, Generic Rewrites & Audit Mapping

Companion reference for `content-formatting`.

---

## 1. Why AI-Generated Text Feels Hard to Read (`arXiv:2610.29162`)

In *"Why is AI-generated language so hard to understand?"* (Thomas Hikaru Clark,
Matias B. Martin, & Kyle Mahowald, 2026), the authors show that post-training
language models for code, maths, and length efficiency pushes prose towards
maximum information density — opposite to how human language evolves for smooth
comprehension under working-memory limits.

Six measurable patterns create reading friction:

| Pattern | Why It Hurts Humans | Fix |
| :--- | :--- | :--- |
| **Stacked noun compounds** (3+ nouns in a row) | Creates grouping ambiguity and slows scanning | Unpack with verbs or prepositions (*"checks that run before each release"*) |
| **Long syntactic dependencies** | Strains working memory before the main verb resolves | Keep subject and verb close; split long multi-clause sentences |
| **Low-frequency n-grams** | Surprising word pairings take longer to process | Prefer familiar, everyday phrasing |
| **Inanimate subjects + animate verbs** | Violates reader expectations (*"the pipeline swallows errors"*) | Name the user, command, or product with concrete verbs |
| **Ad-hoc denominal verbs** | Forces syntactic re-evaluation (*"parameterise it"*, *"mux it"*) | Use standard verb phrases (*"pass options to it"*, *"combine them into"*) |
| **Reduced object relative clauses** | Dropping *"that"* forces backtracking | Keep *"that"* or *"which"* when it makes parsing immediate |

**Core principle:** Human prose relies on **Uniform Information Density (UID)**
(Levy & Jaeger, 2007; Jaeger, 2010) — spreading information smoothly across
short sentences and structured lists instead of compressing every detail into
one clause.

---

## 2. Generic Before / After Rewrite Examples

### README Overview Sentence

**Before (multi-clause compression + stacked noun compounds):**
> The onboarding guide directs the agent to inspect existing local
> customisations and classify repo skills, add the plugin cleanly, bootstrap or
> align `ROADMAP.md` without placeholder boilerplate, optionally configure
> per-workflow project overlays, wire a concise pointer into `AGENTS.md`, and
> verify the setup.

**After (scannable list with short sentences):**
> The onboarding guide walks your agent through setup step by step:
>
> - Inspect existing local skills and repo docs.
> - Install the plugin and create or align `ROADMAP.md`.
> - Optionally configure project-specific overlays.
> - Add a short workflow pointer to `AGENTS.md` and verify the result.

### Changelog / Release Note Bullet

**Before (wall of text + internal helper leakage):**
> **Configuration validation & test coverage:** Added `validateConfigSchema()`
> in `src/config/validator.ts` (enforcing strict casing, regular file checks,
> UTF-8 BOM stripping, escaping/dangling symlink guards, and stray `.tmp`/`.bak`
> file rejection across both dev and build modes) along with unit and
> integration tests in `src/config/validator.test.ts`.

**After (user-facing outcome, zero leaked internals):**
> **Stricter config validation:** Config checks now catch broken or escaping
> symlinks, case mismatches, and stray temporary files in both local and release
> builds.

### Feature Card

**Before (plumbing & noun stack):**
> Pass captured display frames straight into hardware encoder pipelines via
> zero-copy GPU texture handles and surface-format conversion to eliminate CPU
> staging readbacks across primary and secondary monitors.

**After (outcome-led, plain verbs):**
> Your graphics card handles screen capture and video encoding directly, which
> keeps CPU usage low even across multiple monitors.

### Security Explanation

**Before (primitive list without user benefit):**
> Mutual HMAC binds every session to the live TLS certificate, and pairing URIs
> enforce pre-auth constant-time SHA-256 pinning before handshake completion.

**After (clear user guarantee):**
> Every connection verifies the remote device's unique certificate fingerprint
> before sign-in, preventing anyone on the network from spoofing or intercepting
> your session.

### Install / Download Card

**Before (dense prose block):**
> Run on the laptop or desktop you are sitting at. Includes transparent OS
> keychain credential encryption with opt-in biometric or passphrase startup
> lock and fail-closed `423 Locked` API gating, encrypted portable backup
> archives, optional QUIC multiplexed transport, multi-monitor streaming with
> synced audio, file transfers up to 2 GB, and an offline sandbox mode.

**After (short intro + scannable bullets):**
> Install this app on the computer that you are sitting at.
>
> - Protect saved credentials with your OS keychain and an optional startup lock.
> - Back up and move your settings in one encrypted file.
> - Stream across multiple monitors with synced audio and transfer files up to 2 GB.
> - Test every feature offline first with the built-in sandbox mode.

---

## 3. Read-Only Audit Mapping for `review-changes`

When `content-formatting` is triggered as a companion audit skill during
[review-changes](../../review-changes/SKILL.md) (for example via
`.agents/project-skills/review.md`), keep `review-changes`'s strict read-only
contract, `APPROVE | CHANGES REQUESTED` verdict, and four-tier severity rubric
authoritative:

| Severity | When to use for copy / documentation diffs |
| :--- | :--- |
| **Blocker** | Factual inaccuracy introduced while rewriting, dropped safety/security/breaking-change warnings, broken commands or links, or violation of an explicit repository invariant (such as leaking forbidden internal details or altering agent-facing contracts when only human copy was in scope). Never escalate pure stylistic phrasing preferences to **Blocker** or **Warning**. |
| **Warning** | Severe engineering context leakage in user-facing entry copy (raw internal symbols, opcodes, or plumbing replacing user-facing explanation), major walls of text that obscure critical setup/upgrade steps, or terminology/house-style violations that break an explicit repository rule. |
| **Suggestion** | Multi-clause sentences (35+ words), stacked noun compounds (3+ nouns), denominal jargon, or dense changelog/README blocks that would scan much better when split or unpacked. |
| **Nit** | Minor wording polish, overt `that`/`which` clarity tweaks, ordinary spelling-consistency tweaks, or small density-budget trims. |

### Read-Only Audit Checklist

1. Confirm only human-facing files in the diff are being evaluated under copy
   clarity rules (skip agent contract files unless explicitly requested).
2. Scan added or edited prose for:
   - Sentences over ~35 words packing multiple unrelated clauses.
   - Stacked noun compounds of 3+ nouns that obscure meaning.
   - Internal function names, private module paths, raw status codes, or
     implementation plumbing leaked into top-level overviews or release notes.
   - Inanimate metaphorical verbs or compressed denominal jargon.
   - Dropped prerequisites, safety warnings, or inaccurate commands caused by
     over-simplification.
3. Propose concise concrete rewrites for reported findings rather than vague
   advice ("make this clearer").
4. Record any unrun link-check, docs-build, or lint commands under
   **Verification Gaps** without executing them.

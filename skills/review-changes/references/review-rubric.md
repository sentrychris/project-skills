# Code Review Severity Rubric & Checklist

Reference guide for `review-changes`.

## 1. Severity Levels

| Severity | Definition | Blocks approval? |
|---|---|---|
| **Blocker** | Correctness bug, crash/panic on untrusted or external input, data loss/corruption, security vulnerability, race condition/deadlock/re-entrancy/lifecycle bug, broken project invariant (from `AGENTS.md`/docs), build/type/CI breakage, or missed explicit milestone/scope requirement. | **Yes** |
| **Warning** | Unhandled edge case, weak error handling, cross-platform or conditional-compilation gap (e.g. `dead_code` on another OS/target), avoidable performance/allocation regression, missing test coverage for changed behaviour, or stale/inaccurate documentation. | **Yes** |
| **Suggestion** | Cleaner structure, maintainability improvement, cross-surface UX/API parity, accessibility polish, or stronger test assertions. | No (recommended to address during milestone phase loops) |
| **Nit** | Naming, formatting, doc-comment conventions, spelling consistency, or minor clarity tweaks. | No (quick to address during milestone phase loops) |

## 2. Cross-Cutting Review Checklist

Apply only the dimensions relevant to the diff:

1. **Scope & Requirements**
   - Every item in the phase plan or `ROADMAP.md` section is actually
     implemented end to end (no silent TODOs, half-wired flags, or dead paths).
   - No unrelated edits, accidental lockfile/version churn, or temporary files.
2. **Correctness & Edge Cases**
   - Boundary values (empty collections, zero/negative numbers, `NaN`/infinity,
     Unicode/surrogate boundaries, missing/corrupted config or external data).
   - Backwards compatibility and migration of persisted state or wire formats.
   - Idempotency and cleanup on early returns or error paths.
3. **Concurrency, Lifecycle & State**
   - No blocking I/O or heavy computation on single-threaded event loops / UI
     threads.
   - No lock/borrow held across `.await`, callbacks, or re-entrant system calls.
   - Timers, listeners, handles, subscriptions, and background tasks clean up
     reliably on close/unmount/drop.
4. **Security & Boundaries**
   - External input validated and bounded; secrets/tokens never logged, leaked
     in diagnostics, or committed.
   - Auth, origin/host checks, path traversal, and permission boundaries kept
     intact.
5. **Portability & Parity**
   - Conditional compilation (`#[cfg(...)]`, platform stubs, feature flags)
     stays warning-free across all target platforms.
   - Shared behaviour, copy, and tokens stay consistent across surfaces (CLI,
     API, desktop, web).
6. **Tests & Documentation**
   - Every changed behaviour and bug fix has a focused test asserting real
     outcomes (not tautologies).
   - Docs (`README.md`, `docs/`, `ROADMAP.md`, local skills) accurately
     describe the code as it behaves now and follow repo doc rules.

## 3. Mapping Domain Overlays & Companion Audits

When `.agents/project-skills/review.md` or a triggered companion audit skill is
loaded (see
[overlay-contract.md](../../configure-project-skills/references/overlay-contract.md)):

- **Map domain findings onto the four severities above:**
  - Violated hard domain invariants, trust-boundary/security regressions,
    lifecycle/resource leaks, or forbidden patterns → **Blocker**.
  - Unhandled domain edge cases, missing targeted domain tests, or drift from
    domain architecture/protocol docs → **Warning**.
  - Domain clarity, maintainability, or minor polish → **Suggestion** or
    **Nit**.
- **Keep Verification Gaps strictly read-only:**
  - List domain checks from `## Domain Verification Gaps to Flag` in
    `review.md` whenever matching subsystems changed.
  - List any build, test, format, or mutating commands mentioned by an overlay
    or companion skill without executing them.
  - Flag any invalid, repo-escaping, or missing/unavailable overlay, doc, or
    companion skill reference rather than guessing its rules.
- **Contract precedence:** If an overlay or companion skill defines different
  verdict labels or asks to edit files or run build/test commands,
  `review-changes` keeps `APPROVE | CHANGES REQUESTED`, four severity tiers,
  and strict read-only execution.

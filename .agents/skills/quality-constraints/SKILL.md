---
name: quality-constraints
description: "Record testable quality criteria and audit changes that may weaken them. Use when defining measurable quality gates or checking for skipped tests, disabled checks, suppressions, relaxed thresholds, or unexplained snapshot updates."
metadata:
  forks: "addyosmani/agent-skills/skills/constraint-driven-development garrytan/gstack/review/gate-integrity.md"
---

# Quality constraints

## Establish the bar

Find the project's quality criteria through `AGENTS.md`. Read applicable acceptance criteria, CI jobs, check scripts, runner configuration, and any existing exception policy. Record the source and revision of each enforced rule. Measure an observed baseline only when the check and result are available under comparable conditions. An observed value becomes a target only through the project's approval process.

For each agreed criterion, record its scope, expected result or threshold, how to check it, and where it blocks work, if anywhere. Point to canonical acceptance criteria and check commands instead of duplicating them. Label criteria whose enforcement has yet to be demonstrated. When authorized to add or change enforcement, use the project's existing tooling and show that the real check rejects a known violation and accepts a valid control. For report-based checks, also establish that absent, invalid, or failed reports cannot pass.

Ask about missing criteria only when the user is available and the answer affects the work. Label suggested targets as proposals. In unattended runs, record missing decisions, keep established gates in force, and complete independent work that can be checked against them. Leave any work that depends on a missing decision open.

When asked to record criteria, update their existing home. If `AGENTS.md` has no pointer, look for an existing home first. If none exists, create `CONSTRAINTS.md` at the project root, following the project's document style. Add a discovery line to `AGENTS.md` when you create or adopt a record. Keep agreed criteria, measured baselines, open decisions, and approved exceptions distinguishable.

## Audit changes to the bar

Compare the candidate patch, including in-scope uncommitted files, with the agreed base or the captured pre-change state. If that baseline cannot be recovered, report which comparisons remain unverified. Trace changed commands through CI, scripts, and configuration to see what actually runs and what causes failure.

- Look for tests deleted, skipped, or focused, removed or weaker assertions, and changed test discovery.
- Look for disabled lint or type checks, new excludes or suppressions, optional jobs, and ignored exit codes.
- Check whether thresholds, budgets, retries, or tolerances let a previous failure through.
- Match each snapshot or golden update to its owning test and the intended behavior change. Inspect the changed output and its evidence even when the source changed alongside it.

For each candidate finding, cite the changed location, the criterion or behavior it protected, and what can pass now. Account for a renamed check or equivalent replacement. Existing suppressions and justified changes are context for the comparison.

For exceptions, record the affected rule and scope, concrete reason, approval evidence required by the project, and any expiry or follow-up. Verify the cited approval through the project's records. Keep unresolved exceptions visible and preserve the existing criteria. Make gate edits only within the authorized scope.

Report the criteria recorded, findings and dispositions, checks actually run and their results, and unresolved decisions or evidence. An audit without a reportable finding still lists its coverage and gaps.

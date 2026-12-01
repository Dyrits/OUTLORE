# Handoff: Overall architecture audit of 2026-12-01

Supersedes: none
Workspace: OUTLORE repository, branch `main`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Scan the whole codebase for deepening opportunities and refine the candidate the owner picks into a design (interface shape, what sits behind the seam, which tests survive), recording glossary terms and decision records as they settle.
Done means a chosen candidate has an agreed design ready to implement, or is rejected with a recorded reason.

## State

- The report `documentation/architecture-audit/architecture-audit-2026-12-01-0910.html` holds 14 candidates: 6 Strong, 6 Worth exploring, 2 Speculative, plus side notes and the status of earlier audits' candidates. Verified: file written and committed with this handoff.
- Counts in the report were measured by three read-only explorers on 2026-12-01 against `main` at `9e2640bf` and `fix/retry-failed-wake` at `18b1c0bf`. Assumed: still accurate on newer `main` (`4602f29f`, Release 0.2.14-Pre-Alpha), not re-measured.
- Top recommendation: candidate 1, one thread status module (what each thread state allows), because CHG-0764 and CHG-0812 came from the same drift. Quick win beside it: candidate 5, harness containment and quirks as facts of the harness definition (`vault/vaultLayer.ts:12` probes 4 of 12 harnesses, a latent fail-open).
- A third bug read from the code, not reproduced: a Failed thread later held by a budget keeps its `failure`, the app offers Retry and `retryThread` refuses. Assumed.
- The owner has not yet picked a candidate. No code was changed.

## Decisions

- Candidate 5 merges two explorers' findings (Vault containment list and the one-harness branches in `work/`) into one candidate.
- Exploration ran as Outlore errands, not subagents, per the realm rule.

## Next

1. Ask the owner which candidate to explore; recommend 1 (thread status), or 5 as the small quick win.
2. Re-measure the chosen candidate's counts on current `main` before designing.
3. Walk its design with the owner: constraints, dependencies, shape of the deepened module, what sits behind the seam, which tests survive; record new terms in `documentation/glossary.md` and any load-bearing rejection as a decision record.

## Open questions

- Which candidate the owner picks.
- Whether candidate 1 should land before or after CHG-0812 (`fix/retry-failed-wake`) is merged, since both touch `work/threadRecovery.ts`.

## Sources

- [Report](../../documentation/architecture-audit/architecture-audit-2026-12-01-0910.html)
- Earlier audits: `documentation/architecture-audit/architecture-audit-2026-11-27-0124.html`, `-2026-11-24-0731.html`, `-2026-11-21-0702.html`
- [Changelog 0.2.14-Pre-Alpha](../../documentation/changelog/0.2.14-Pre-Alpha.md) for CHG-0764, CHG-0812, CHG-0814

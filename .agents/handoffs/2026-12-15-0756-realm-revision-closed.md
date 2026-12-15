# Handoff: the Realm workspaces revision, closed as 0.4.0-Experimental

Supersedes: `2026-12-08-2030-realm-crests-and-dot.md`
Workspace: Outlore (`Dyrits/OUTLORE`), branch `claude/close-realm-revision` from `main` at `3d999f6d`, pull request against `main`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Close the Realm workspaces revision: give each of the 14 acceptance lines a verdict, list the release's breaking changes, and number the release 0.4.0-Experimental (it was 0.3.1-Experimental). Done is the branch merged, 0.3.0-Experimental published from its archive, and the 0.4.0-Experimental tag cut.

## State

- Verified now (commands run on `3d999f6d` in this session): `bun run typecheck` exits 0 in all 7 workspaces; `bunx biome check .` reports 6 warnings and 1 info, no error; `bun run test` passes 668 files and 5,451 tests, with 5 files and 64 tests skipped.
- Verified now: lines 1, 2, 9, 11 and 12 re-run alone (7 files, 72 tests pass); the line 7 search prints nothing.
- The commit `Close the Realm revision as 0.4.0-Experimental (CHG-1018, CHG-1019)` holds the work: the proof `documentation/verification/2026-12-15-realm-workspaces-revision.md` (overall not proven: nothing was seen on a window, phone or second computer), changelog entries CHG-1018 and CHG-1019, task 59 marked Built, and the status lines of the specification, blueprint, glossary, architecture and work in progress. The changelog file is renamed `0.3.1-Experimental.md` to `0.4.0-Experimental.md`; links to it follow; dated records (other changelog entries, decision records, verification records, research, handoffs) keep the old number on purpose. Verified: no broken relative link in the changed documents.
- No agent reviewer ran: the change is documentation only, so the review was a read of the diff and the link check above.
- Verified with the remote: the tag `0.3.0-Experimental` and the branch `archive/0.3.0-Experimental` both stand at `6ceb581f`; no GitHub release exists for that tag; the tag run of 2026-12-03 built all 7 files and failed at its publish step, with the files still stored on the run. Assumed: the failure was a release left from CHG-0949's deleted draft.
- Not done: the tag is not republished. Deleting a remote tag is refused by the repository's pre-push hook and, from the agent's session, by GitHub's proxy (HTTP 403), even with the owner's approval of the hook bypass.

## Decisions

- Task 59 was chosen by the owner on 2026-12-15 (CHG-1019).
- 0.4.0-Experimental replaces 0.3.1-Experimental, and 0.3.0-Experimental is to be published again from the archive branch (the owner, 2026-12-15; CHG-1018).
- The owner approved deleting the remote tag `0.3.0-Experimental` and pushing it again from `6ceb581f`, and approved bypassing the pre-push hook for that deletion. It could not be done from the agent's session.
- Dated records keep the number they were written with, as with the Iskios rename (CHG-0285).

## Next

1. The owner deletes the remote tag `0.3.0-Experimental` (the GitHub Tags page, or `git push origin :refs/tags/0.3.0-Experimental` from a checkout, which needs `--no-verify`). Then push the same annotated tag from `6ceb581f` (`git push origin refs/tags/0.3.0-Experimental`), watch the tag run, and confirm the release appears. The alternative that needs no deletion: re-run the failed publish job of run 47208181518.
2. After the pull request is merged, cut the `0.4.0-Experimental` tag on `main`; the release workflow refuses a repeated or lower number and a published release.
3. The owner's live checks listed in the batch records and the proof, `bun run package`, and the icon colors per theme (not built).

## Open questions

- Why did the 2026-12-03 publish step fail? The log shows only exit code 1 right after the release lookup. The owner or a re-run can answer.
- Whether the owner wants the ADRs 0032 to 0035 (still proposed) accepted now that the work is built.

## Sources

- `documentation/verification/2026-12-15-realm-workspaces-revision.md`
- `documentation/changelog/0.4.0-Experimental.md` (CHG-1018, CHG-1019, and CHG-0949 for the tag's history)
- `documentation/capabilities/realm-workspaces/tasks/59-close-the-release.md`
- `documentation/work-in-progress.md`
- `.github/workflows/package.yml`, `apps/desktop/scripts/check-release.ts`
- GitHub Actions run 47208181518 (tag run of 2026-12-03)

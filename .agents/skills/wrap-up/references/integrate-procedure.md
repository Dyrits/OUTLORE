# Integrate procedure

Bring the work's local commits onto the target's current tip by rebasing them, so the push is a fast-forward and no remote commit is lost. The commits are unpublished, so the rebase needs no force-push. When any of them is already on the remote, stop and ask the user.

## 1. Pin the inputs

1. Fetch the target remote. Resolve the **target pin** to a full commit ID (`<remote>/<branch>`), and the **start** to the local tip. Both stay fixed for the whole procedure, even when the remote advances.
2. When the target branch does not exist on the remote yet, or the target pin is already an ancestor of `HEAD`, nothing is behind: end with "nothing behind".
3. Check the range `target-pin..start` for merge commits. A merge in it needs the user's answer on keeping it (`--rebase-merges`) before the rebase.
4. Record the old merge-base of `start` and the target pin, and create a backup ref: `git update-ref refs/rebase-backup/<branch> <start>`. Undoing the rebase is `git reset --keep refs/rebase-backup/<branch>`.
5. Unrelated local edits recorded in stage 0 block a rebase. Stash them by path (`git stash push -u -- <paths>`) and note the stash. Pop it after the rebase, and report a conflicting pop with the stash left in place.

Done when the pin, start, merge-base, and backup ref are recorded and the working tree is clean for the rebase.

## 2. Rebase and resolve

1. Run `GIT_EDITOR=true git -c rebase.updateRefs=false rebase --no-autostash <target-pin>`, adding `--rebase-merges` when the user asked for it. The override keeps user configuration from moving other local branches.
2. When Git stops on conflicts, resolve them following [resolve-conflicts.md](resolve-conflicts.md). The goal is "bring the target's changes in and keep this work's intent". Keep `GIT_EDITOR=true` on every command that can open an editor.
3. A question the primary sources cannot answer stops the stage: relay one precise question, leave the rebase in progress, and hold the push.

Done when Git reports no unfinished rebase and no unmerged paths, or the rebase stands on one precise question.

## 3. Validate the new tip

- The target pin is an ancestor of the new tip. Compare the old and new ranges with `git range-diff <old-merge-base>..<start> <target-pin>..<new-tip>` and explain every changed or dropped patch, including patches the target already had.
- Both the work's intent and the target's relevant changes survive. A passing suite does not explain a lost patch. A conflict resolution that changes behavior gets a focused regression test.
- The repository's checks pass on the new tip, and `git diff --check <target-pin>..<new-tip>` is clean. Commit any fix they require. A check that fails, fails in the report, whatever its origin (compare against the target pin in a separate worktree to say where it comes from); only the user can waive it.
- The proof from stage 2 covers the code as it was before integration. When any conflict was resolved, say so in the report and the handoff.

Done when the new tip has intent evidence and passing checks, or the failing checks are named and the push is held.

Report the start and new tip, each conflict and its decision, the `range-diff` explanation, the checks with results, and the undo command.

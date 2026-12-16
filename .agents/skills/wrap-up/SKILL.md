---
name: wrap-up
description: "Finish the current work in one pass: review and refactor it, verify it with a reproducible proof, write a handoff, then commit, integrate remote changes, and push the branch. Use when the user asks to wrap up, finish, or ship the work, or asks for review, verification, a handoff, a commit, and a push together."
argument-hint: "Optional: the fixed point to review from, and the remote or branch to push to"
---

# Wrap up

Take finished work from the working tree to the remote in six stages, in this order: review and refactor, verify, commit, integrate, hand off, push. The user's request to wrap up authorizes the commit and the push of the current branch, and nothing else outward-facing.

Copy this checklist and track progress:

```
- [ ] 0. State pinned
- [ ] 1. Reviewed and refactored
- [ ] 2. Verified
- [ ] 3. Work committed
- [ ] 4. Integrated
- [ ] 5. Handed off
- [ ] 6. Pushed
```

## 0. Pin the state

Resolve these once, before any edit, and keep them for every stage:

- **Fixed point**: the commit, branch, or tag the user passes. Otherwise the merge-base of `HEAD` with the branch's upstream, or with the default branch when there is no upstream. Ask only when neither resolves.
- **Target**: the remote and branch the user passes. Otherwise the current branch's upstream; with none, `origin` (or the only remote) and a branch of the same name.
- **Scope**: `git status --short` and the diff from the fixed point, split into the work to ship and unrelated local edits. Record the shipped paths. Unrelated edits stay untouched and unstaged through every stage. Resolve unclear ownership with the user before editing the file.

Done when the fixed point, target, and shipped paths are written down. An empty diff ends the run with nothing to ship.

## 1. Review and refactor

Follow [review-procedure.md](references/review-procedure.md) against the pinned fixed point and scope. It leaves accepted refactors uncommitted.

Done when every finding has a disposition and the repository's checks pass after the refactors.

## 2. Verify

Follow [verify-procedure.md](references/verify-procedure.md) against the end state of stage 1, so the proof covers the refactored code. It leaves the proof and any new tests uncommitted.

Done when every claim has a verdict and the proof records its reproduction.

## 3. Commit the work

Stage paths by name: the shipped paths, the proof and its logs, new tests, and document lines the stages added. Never stage with `git add -A` or `git add .`, and leave unrelated edits unstaged. Read `git diff --staged` for secrets and stray files before committing.

Match the repository's commit message convention (read recent `git log`). Make one commit for the work and its proof. A failing commit hook gets fixed and committed again; skip no hook.

Done when `git status --short` lists only the unrelated edits recorded in stage 0, plus the handoff files stage 5 will write.

## 4. Integrate

Follow [integrate-procedure.md](references/integrate-procedure.md): it fetches the target and, when the target holds commits that `HEAD` lacks, rebases the work's commits onto its tip, resolves conflicts, and reruns the checks. It ends at once when nothing is behind.

Done when `HEAD` contains the fetched target tip and the checks pass, or the procedure reported nothing behind.

## 5. Hand off

Write a handoff following [handoff-format.md](references/handoff-format.md) exactly, so a fresh agent with no skill installed can resume.

1. **Settle local or shared.** The repository already answers it when `.agents/handoffs/` is listed in `.gitignore` (local-only), earlier handoffs are tracked (shared), or an `AGENTS.md` note says so; follow that without asking. Otherwise ask once: add `.agents/handoffs/` to `.gitignore` for local-only history, or commit handoffs for shared history.
2. **Place it in its thread.** List `.agents/handoffs/`. When this session continues a thread that already has a handoff, supersede the newest handoff of that thread. A side task forked off the current work starts a thread forked from it. Anything else starts a new thread.
3. **Write the new file** with the template's sections, in order, including the "To resume" paragraph. Goal and Next describe what the work is for and what remains. State cites the work commit by subject and hash (a rebase in a later push retry changes the hash, never the subject), the review's open findings, and the proof's path and verdicts. Mark a claim in State as verified only after checking it now (read the file, run the command); otherwise mark it assumed.
4. **Update the pointer** in the nearest `AGENTS.md` following the format's Pointer section: replace this thread's line, or add one. Create `AGENTS.md` with that line when none exists.
5. **Check both files against the format**: sections present and in order, "To resume" intact, the supersedes line names an existing file, nothing secret, and exactly one `AGENTS.md` line for this thread.
6. **Commit them** when handoffs are shared: stage the handoff file and `AGENTS.md` (plus `.gitignore` if step 1 changed it) by name, and make a second commit. Local-only handoffs stay uncommitted.

Done when the handoff file and its pointer pass step 5, and `git status --short` lists only the unrelated edits.

## 6. Push

Push to the target from stage 0 with `git push`, adding `-u <remote> <branch>` when the branch has no upstream. A rejected push means the remote moved after stage 4: run stage 4 again, then push again. A second rejection stops here with the divergence shown, for the user to decide. Force-push never happens, and the push goes to the target only.

Done when the remote branch's tip equals local `HEAD` (check with `git ls-remote <remote> <branch>`).

## Holds

A **hold** stops stages 3, 4, and 6 and never stops stages 1, 2, and 5, so the handoff records what held. Under a hold the handoff stays uncommitted until the user decides. Hold when:

- a verification claim failed, or a check the work caused fails;
- a Specifications finding on a requirement is still open;
- the staged diff holds a secret;
- stage 0 could not separate the work from unrelated edits;
- the repository is in a detached HEAD state, or a rebase, merge, or cherry-pick that this run did not start is in progress;
- the integration stands on a question, or a check fails on the integrated tip.

On a hold, report it and ask whether to commit and push anyway.

## Report

End with one line per stage and its result: findings resolved and still open per axis, the overall verdict and claim counts with the proof's path, the handoff's path, what stage 4 did (up to date, or rebased with its conflicts and checks), the commit hashes (one for the work, one for a shared handoff), and the pushed ref. Name every hold and every unrelated edit left in the working tree.

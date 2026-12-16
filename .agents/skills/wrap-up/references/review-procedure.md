# Review and refactor procedure

Two independent axes inspect the same starting diff, then the accepted refactors are applied and verified:

- **Standards**: does the code conform to the repository's documented coding standards, and which baseline smells justify a refactor?
- **Specifications**: does the code faithfully implement the originating behavior agreement, and does the refactor preserve its requirements?

Reviewers gather evidence and propose concrete changes. The coordinating agent (you) checks their evidence and performs the edits, then asks the same reviewers to verify the result using their existing context.

## Contents

- 1. Capture the starting state
- 2. Find the originating behavior agreement
- 3. Find the standards sources
- 4. Review both axes
- 5. Apply supported refactors
- 6. Verify with the same reviewers
- 7. Record the result

## 1. Capture the starting state

Use the fixed point, `HEAD`, and scope pinned in stage 0. Record their merge-base once.

Capture the starting diff before any refactor:

- For committed work, `git diff <merge-base> <starting-HEAD>`.
- For work in progress, `git diff <merge-base>`, which includes staged and unstaged changes to tracked files.
- Untracked files that belong to the work, as separate new-file patches or snapshots, without staging them. Record which paths are included.

Restrict every captured diff to the shipped paths. Save the starting patch, the starting contents of reviewed files, the commit list (`git log <fixed-point>..<starting-HEAD> --oneline`), and the scope outside the repository (under `$TMPDIR`) for both reviewers. A bad reference ends the run before dispatch.

## 2. Find the originating behavior agreement

The project documents and their rules are in [project-documents.md](project-documents.md); its terms apply. Recover the authorized behavior from the user, tasks, specifications and requirements, or a user-approved batch in working state. When `AGENTS.md` points to a task tracker configuration, fetch the relevant task references through its workflow.

Freeze copies of the agreement and the verification evidence beside the starting diff. Distinguish agreed behavior from unresolved proposals in a draft and from unapproved backlog candidates. Do not infer the agreement from the implementation under review.

When no behavior agreement is recoverable, ask the user to supply it or to consent to a Standards-only review. After that consent, skip the Specifications axis and report "no specifications available".

## 3. Find the standards sources

Find the repository's instructions about how code is written: the conventions file and other standards documents `AGENTS.md` points to, `CONTRIBUTING.md`, and applicable steering files. Read the conventions file first when it exists. When none exists, continue with the smell baseline alone and report that the repository documents no coding standards. Read decision records and the glossary when they constrain the changed code.

On top of the repository's documents, Standards always carries this **smell baseline**: Fowler's code smells (_Refactoring_, ch. 3), applied even when a repository documents nothing. Two rules bind it:

- **The repository overrides.** A documented standard wins; where it endorses something the baseline would flag, suppress the smell.
- **Always a judgement call.** Each smell is a labelled heuristic ("possible Feature Envy"), never a hard violation. Skip anything tooling already enforces.

Each smell reads *what it is* → *how to fix*:

- **Mysterious Name**: a function, variable, or type whose name does not reveal what it does or holds. → Rename it; if no honest name comes, the design is murky.
- **Duplicated Code**: the same logic shape appears in more than one hunk or file in the change. → Extract the shared shape and call it from both.
- **Feature Envy**: a method that reaches into another object's data more than its own. → Move the method onto the data it envies.
- **Data Clumps**: the same few fields or parameters keep travelling together. → Bundle them into one type and pass that.
- **Primitive Obsession**: a primitive or string standing in for a domain concept. → Give the concept its own small type.
- **Repeated Switches**: the same `switch` or `if` cascade on the same type recurs across the change. → Replace it with polymorphism, or one map both sites share.
- **Shotgun Surgery**: one logical change forces scattered edits across many files. → Gather what changes together into one module.
- **Divergent Change**: one file or module is edited for several unrelated reasons. → Split it so each module changes for one reason.
- **Speculative Generality**: abstraction, parameters, or hooks added for needs the specifications do not have. → Delete it and inline until a real need shows.
- **Message Chains**: long `a.b().c().d()` navigation the caller should not depend on. → Hide the walk behind one method on the first object.
- **Middle Man**: a class or function that mostly delegates onward. → Cut it and call the real target directly.
- **Refused Bequest**: a subclass or implementer that ignores or overrides most of what it inherits. → Drop the inheritance and use composition.

## 4. Review both axes

Dispatch a Standards subagent and a Specifications subagent with fresh contexts. Each gets the working directory, the captured starting patch and scope, the resolved references, and the commit list. Wait for both reports before editing, and keep their agent identifiers for step 6. Without a way to dispatch subagents, run the two axes yourself as separate passes, Standards first, each from the captured artifacts alone, and write each pass's findings down before starting the next.

Both briefs require stable finding identifiers, file and hunk references, supporting evidence, a concrete proposed change, and the expected effect on behavior. Tell each reviewer: "Perform your assigned axis directly, without editing files or spawning further agents." Keep each report to findings and evidence, with no preamble and no dropped findings.

The **Standards** brief includes the standards-source paths and the full smell baseline. Ask for every documented violation, citing its source file and rule, and each plausible baseline smell, naming it and quoting the hunk. Separate documented violations from judgement calls, honor repository overrides, and skip rules tooling already enforces. For a smell, explain the concrete benefit of the refactor; the label alone is not evidence.

The **Specifications** brief includes the frozen agreement, applicable requirements, and verification evidence. Ask for missing or partial requirements, behavior beyond the agreed scope, and requirements implemented incorrectly. Each finding quotes the agreement and names the tests or acceptance evidence that establish the behavior. Appearance and interaction acceptance need human judgment; automated checks alone do not establish them.

## 5. Apply supported refactors

Check each finding against its cited source and the current code. Keep identifiers and axes intact, and record each finding as accepted, dismissed with evidence, or awaiting a decision.

Apply accepted Standards changes in small steps, preserving observable behavior and agreed public interfaces. Use the existing tests as the behavior baseline and run the relevant checks before and after. When those tests already fail, report it and establish which behavior is reliable before refactoring the affected code.

A Specifications finding that needs a behavior change is an implementation gap, and a refactor cannot close it: keep it open with its requirement and evidence, and never edit the specifications or weaken a test to resolve it. Ask for a decision only when a finding needs a new business rule or interface agreement, and keep applying the independent refactors meanwhile.

Done when every finding has a disposition and every accepted refactor is applied or has a concrete reason it remains open. Leave the refactors uncommitted.

## 6. Verify with the same reviewers

Capture the patch from the starting state to the final state, including new files, and the complete final diff against the merge-base. Send these with the finding dispositions and check results back to the original reviewers, reusing their contexts instead of dispatching a new review. Each reviewer marks its findings resolved or open with evidence and inspects for regressions the refactor introduced. The Standards reviewer checks the applied refactors; the Specifications reviewer checks that required behavior and interfaces remain intact.

Run the checks the repository requires for the change. After a formatting or lint auto-fix, rerun only lint or typechecking unless a behavioral change needs tests. A concrete regression gets corrected and the affected change rechecked. Stop when the accepted refactors are verified or a specific blocker remains; further subjective smell suggestions go in the report and start no new review loop.

## 7. Record the result

Report separate `## Standards` and `## Specifications` sections. For each finding give its evidence, disposition, applied change, and verification status, and separate verified refactors from outstanding implementation requirements, rejected suggestions, and decisions still needed. With no specifications, say "no specifications available" under that axis. Include the checks run and their results.

Update working state with open findings, evidence, blockers, and resumption pointers when the project keeps one. End with findings resolved and still open per axis and the worst remaining issue in each, without a single overall verdict.

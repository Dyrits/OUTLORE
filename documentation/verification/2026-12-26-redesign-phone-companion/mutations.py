"""Break the phone's Companion sheet one way at a time and see its tests fail.

Run from a scratch worktree of the end state (never the checkout under review): python3 mutations.py <worktree>
"""
import pathlib, re, subprocess, sys

root = pathlib.Path(sys.argv[1])
rules = "apps/app/src/conversation/phoneCompanionRules.ts"
sheet = "apps/app/src/conversation/phoneCompanionSheet.tsx"
mutations = [
    ("a removed account lists the harness's models", rules, 'problemOf(harnesses, current) === null ? listed : []', 'listed'),
    ("a current model no longer listed is dropped", rules, 'offered.includes(current.model) ? offered : [...offered, current.model]', 'offered'),
    ("a backup on the thread's account is listed twice", rules, '!isSameAccount(backup, current) &&', ''),
    ("repeated backups are all listed", rules, '=== index,', '>= 0,'),
    ("a backup's effort is hidden", rules, 'rowOf(backup, false, backup)', 'rowOf(backup, false, { ...backup, effort: "default" })'),
    ("the problem of an account is not said", rules, 'problem === null ? detail : `${detail}, ${problem}`', 'detail'),
    ("an unavailable row can be chosen", rules, 'row.isCurrent || row.problem !== null', 'row.isCurrent'),
    ("every row changes only the model", rules, 'isSameAccount(current, row.runner) ? "model" : "runner"', '"model"'),
    ("another account counts as the same", rules, 'one.harness === other.harness && one.accountId === other.accountId', 'one.harness === other.harness'),
    ("the inherited permission is pinned", rules, 'pressed === (ownMode ?? usualMode)', 'pressed === ownMode'),
    ("a model change keeps an effort it does not offer", sheet, 'if (choice === "model") chooseModel(row.runner.model);', 'if (choice === "model") hand(row.runner);'),
    ("the current effort is sent again", sheet, 'if (effort !== current.effort) picker.onEffort(effort);', 'picker.onEffort(effort);'),
    ("the effort bar shows without levels", sheet, 'effortOptions.length > 1 &&', 'effortOptions.length > 0 &&'),
    ("the default mode is never said", sheet, '{ownMode === null && <Text', '{false && <Text'),
    ("there is no way back to the default", sheet, 'onPress={() => setMode(null)}', 'onPress={() => {}}'),
    ("a backup is handed over at the default effort", sheet, 'if (choice === "runner") hand(row.runner);', 'if (choice === "runner") hand({ ...row.runner, effort: "default" });'),
    ("a backup is handed over on the thread's account", sheet, 'if (choice === "runner") hand(row.runner);', 'if (choice === "runner") hand({ ...row.runner, accountId: thread.accountId });'),
    ("a backup's row loses its effort", rules, 'rowOf(backup, false, backup)', 'rowOf({ ...backup, effort: "default" }, false, backup)'),
    ("a refusal is silent", sheet, '[runnerAction.error, modeAction.error, readError]', '[readError]'),
    ("the next choice forgets the one on its way", sheet, 'const current = asked?.next ?? hosted;', 'const current = hosted;'),
    ("a permission change swallows the runner's refusal", sheet, 'void modeAction.run(', 'void runnerAction.run('),
    ("what was asked stays after the thread moves on", sheet, 'if (asked !== null && !runnerAction.isPending && !isSameRunner(hosted, asked.over)) setAsked(null);', ''),
    ("a half-done change replaces what was asked", sheet, '!runnerAction.isPending && !isSameRunner', '!isSameRunner'),
    ("a refused choice stays on show", sheet, 'if (outcome._tag === "Failed") setAsked(null);', 'void outcome;'),
    ("plan limits show when none are reported", sheet, 'limits !== null && limits.windows.length > 0 &&', 'panel !== null &&'),
]

def tests():
    return subprocess.run(
        ["node", "node_modules/vitest/vitest.mjs", "run", "apps/app/test/conversation/phoneCompanion"],
        cwd=root, capture_output=True, text=True, timeout=200,
    )


# A test run that cannot start would read as every mutation caught, so the unbroken sources must pass first.
baseline = tests()
if baseline.returncode != 0:
    sys.exit("the tests fail before any mutation:\n" + (baseline.stdout + baseline.stderr)[-3000:])
caught = 0
for name, path, old, new in mutations:
    file = root / path
    original = file.read_text()
    assert original.count(old) == 1, (name, original.count(old))
    file.write_text(original.replace(old, new))
    try:
        run = tests()
        # Only a failing test counts: a file that no longer loads proves nothing about what the tests see.
        failed = run.returncode != 0 and re.search(r"Tests\s+\d+ failed", run.stdout) is not None
        caught += failed
        print("CAUGHT" if failed else "MISSED" if run.returncode == 0 else "ERROR", name)
        if not failed and run.returncode != 0:
            print((run.stdout + run.stderr)[-2000:])
    finally:
        file.write_text(original)
print(f"{caught}/{len(mutations)} caught")
sys.exit(0 if caught == len(mutations) else 1)

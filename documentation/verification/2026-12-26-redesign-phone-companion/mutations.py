"""Break the phone's Companion sheet one way at a time and see its tests fail.

Run from a scratch worktree of the end state (never the checkout under review): python3 mutations.py <worktree>
"""
import subprocess, sys, pathlib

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
    ("the current effort is sent again", sheet, 'if (effort !== thread.effort) picker.onEffort(effort);', 'picker.onEffort(effort);'),
    ("the effort bar shows without levels", sheet, 'effortOptions.length > 1 &&', 'effortOptions.length > 0 &&'),
    ("the default mode is never said", sheet, '{ownMode === null && <Text', '{false && <Text'),
    ("there is no way back to the default", sheet, 'onPress={() => setMode(null)}', 'onPress={() => {}}'),
    ("a backup is handed over at the default effort", sheet, 'if (choice === "runner") hand(row.runner);', 'if (choice === "runner") hand({ ...row.runner, effort: "default" });'),
    ("a backup is handed over on the thread's account", sheet, 'if (choice === "runner") hand(row.runner);', 'if (choice === "runner") hand({ ...row.runner, accountId: thread.accountId });'),
    ("a backup's row loses its effort", rules, 'rowOf(backup, false, backup)', 'rowOf({ ...backup, effort: "default" }, false, backup)'),
    ("a refusal is silent", sheet, 'const said = error ?? readError;', 'const said = readError;'),
    ("plan limits show when none are reported", sheet, 'limits !== null && limits.windows.length > 0 &&', 'panel !== null &&'),
]
caught = 0
for name, path, old, new in mutations:
    file = root / path
    original = file.read_text()
    assert original.count(old) == 1, (name, original.count(old))
    file.write_text(original.replace(old, new))
    try:
        run = subprocess.run(
            ["node", "node_modules/vitest/vitest.mjs", "run", "apps/app/test/conversation/phoneCompanion"],
            cwd=root, capture_output=True, text=True, timeout=200,
        )
        failed = run.returncode != 0
        caught += failed
        print("CAUGHT" if failed else "MISSED", name)
    finally:
        file.write_text(original)
print(f"{caught}/{len(mutations)} caught")

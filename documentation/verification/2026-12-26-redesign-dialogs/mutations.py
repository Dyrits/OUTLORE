"""Break the New Outpost, New Realm and pairing screens one way at a time and see their tests fail.

Run from a scratch worktree of the end state, with its own bun install: python3 mutations.py <worktree>
"""
import pathlib
import re
import signal
import subprocess
import sys

root = pathlib.Path(sys.argv[1])
if (root / ".git").is_dir():
    sys.exit("Give a scratch worktree, not the main checkout: this rewrites source files.")
# A terminated run unwinds through the `finally` below, so the source being mutated is put back.
signal.signal(signal.SIGTERM, lambda *_: sys.exit(143))
outposts = "apps/app/src/outposts/"
request, form, dialog = outposts + "newOutpostRequest.ts", outposts + "useNewOutpostForm.ts", outposts + "newOutpostModal.tsx"
choices = outposts + "outpostSourceChoices.tsx"
realm = "apps/app/src/realmManagement/createRealmModal.tsx"
pairing = "apps/app/src/shell/addHostModal.tsx"
gallery, search = "apps/app/src/crest/crestGallery.tsx", "apps/app/src/crest/crestSearch.ts"
mutations = [
    ("owner/repo is read as a URL", request, "gitHubName.test(input.trim())", "false"),
    ("the Git field is not what is cloned", form, "repositorySourceOf(repository)", 'repositorySourceOf("x")'),
    ("No folder keeps a folder", form, 'folder: source === "Empty" ? null : proposed.path,', "folder: proposed.path,"),
    ("a quest's dialog offers sources", dialog, "{!isFolderRequired && (", "{true && ("),
    ("no source reads as chosen", choices, "aria-checked={isChosen}", "aria-checked={false}"),
    ("the sources stay open while busy", dialog, "isDisabled={isBusy}\n          onChoose", "isDisabled={false}\n          onChoose"),
    ("Add a host does nothing", realm, "onPress={onAddHost}", "onPress={() => {}}"),
    ("choosing a computer does nothing", realm, "onChange={chooseHost}", "onChange={() => {}}"),
    ("the computers stay open while busy", realm, "isDisabled={isBusy}\n            label=", "isDisabled={false}\n            label="),
    ("the theme starts unfolded", realm, "<FoldGroup initial={null}>", '<FoldGroup initial="appearance">'),
    ("a device with no host gets a dialog", pairing, ") : isRequired ? (", ") : false ? ("),
    ("the code is sent untrimmed", pairing, "onPair(code.trim(), name.trim())", "onPair(code, name.trim())"),
    ("a refused code says nothing", pairing, "setError(messageOf(reason));", "setError(null);"),
    ("New Realm's Cancel does nothing", realm, 'label="Cancel" onPress={onCancel}', 'label="Cancel" onPress={() => {}}'),
    ("the dialog's Cancel does nothing", pairing, "onPress={() => onCancel?.()}", "onPress={() => {}}"),
    ("the short grid keeps its order", gallery, "crestsLedBy(matches, lead.number) : matches", "matches : matches"),
    ("no Crest is moved to the front", search, "return lead === undefined ? matches :", "return true ? matches :"),
    ("the short grid's search stays on top", gallery, "{!isCompact && toolbar}", "{toolbar}"),
    # Added after CodeRabbit's review.
    ("a disabled group keeps its keys", "apps/app/src/ui/radioKeys.ts", 'Platform.OS === "web" && !isDisabled ?', 'Platform.OS === "web" ?'),
    ("the computers keep their keys while busy", "apps/app/src/ui/pickers.tsx", "radioGroupKeysOf(options, onChange, isDisabled)", "radioGroupKeysOf(options, onChange)"),
    ("the sources keep their keys while busy", choices, "radioGroupKeysOf(ids, onChoose, isDisabled)", "radioGroupKeysOf(ids, onChoose)"),
    ("a busy computer keeps its tab stop", "apps/app/src/ui/pickers.tsx", "(isDisabled ? {} : radioTabStopOf(index, options.indexOf(value)))", "radioTabStopOf(index, options.indexOf(value))"),
    ("a busy source keeps its tab stop", choices, "(isDisabled ? {} : radioTabStopOf(index, ids.indexOf(chosen)))", "radioTabStopOf(index, ids.indexOf(chosen))"),
]


def tests():
    return subprocess.run(
        ["node", "node_modules/vitest/vitest.mjs", "run", "apps/app/test/outposts", "apps/app/test/realmManagement",
         "apps/app/test/crest", "apps/app/test/shell/addHostModal.test.ts", "apps/app/test/ui/radioKeys.test.ts"],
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
    try:
        file.write_text(original.replace(old, new))
        run = tests()
        failed = run.returncode != 0 and re.search(r"Tests\s+\d+ failed", run.stdout) is not None
        caught += failed
        print("CAUGHT" if failed else "MISSED" if run.returncode == 0 else "ERROR", name)
    finally:
        # A termination that arrives while the source is written back waits until it is whole.
        signal.pthread_sigmask(signal.SIG_BLOCK, {signal.SIGTERM})
        file.write_text(original)
        signal.pthread_sigmask(signal.SIG_UNBLOCK, {signal.SIGTERM})
print(f"{caught}/{len(mutations)} caught")
sys.exit(0 if caught == len(mutations) else 1)

"""Undo each fix of the second review one at a time and see its test fail.

Run from a scratch worktree of the end state (never the checkout under review): python3 mutations.py <worktree>
"""
import os, pathlib, re, subprocess, sys

root = pathlib.Path(sys.argv[1])
shell = "apps/app/src/shell/"
tests = [
    "apps/app/test/shell/" + name + ".test.ts"
    for name in ("archiveMemory", "location", "narrowShell", "phoneListRules", "questColumnHeader", "usePhoneViews")
]
mutations = [
    ("Details' header is not inset", shell + "topBar.tsx",
     "<View style={[local.topBar, hasOwnTitleBar && local.topBarTitle, hasOwnTitleBar && dragRegion]}>\n        {onClose !== null && (",
     "<View style={local.topBar}>\n        {onClose !== null && ("),
    ("a sibling quest counts as named by the row", shell + "location.ts",
     'origin === "chronicle" ? "inbox" : (origin ?? undefined)', "origin ?? undefined"),
    ("Back from a sibling leaves the Inbox", shell + "location.ts", 'inbox: "Inbox",', 'inbox: "Quests",'),
    ("the Archive forgets its tab", shell + "archivePage.tsx", "memory.current = { ...memory.current, tab: next };", ""),
    ("the Archive forgets its search", shell + "archivePage.tsx", "memory.current = { ...memory.current, search: next };", ""),
    ("running is not said", shell + "phoneListRules.ts", '["underway"]', "[]"),
    ("the top bar stays over Details", shell + "narrowShell.tsx", "!shell.isRoot && !showsDetails &&", "!shell.isRoot &&"),
]
env = {**os.environ, "NO_COLOR": "1"}
command = ["node", "node_modules/vitest/vitest.mjs", "run", *tests]
if subprocess.run(command, cwd=root, capture_output=True).returncode != 0:
    sys.exit("the tests fail before any mutation")
caught = 0
for name, path, old, new in mutations:
    file = root / path
    original = file.read_text()
    assert original.count(old) == 1, (name, original.count(old))
    file.write_text(original.replace(old, new))
    try:
        run = subprocess.run(command, cwd=root, capture_output=True, text=True, timeout=200, env=env)
        failed = run.returncode != 0 and re.search(r"Tests\s+\d+ failed", run.stdout) is not None
        caught += failed
        print("CAUGHT" if failed else "MISSED" if run.returncode == 0 else "BROKE", name)
    finally:
        file.write_text(original)
print(f"{caught}/{len(mutations)} caught")

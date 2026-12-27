"""Breaks each behaviour in turn and expects its tests to fail. Run from the root of a scratch worktree with its own
`bun install`: it rewrites source files. Exits nonzero unless every mutation is caught."""

import os
import pathlib
import re
import signal
import subprocess
import sys

A = "apps/app/src/"
MUTATIONS = [
    ("kind left off a wide row", A + "lore/loreEntryRow.tsx", "badge={isWide ? loreEntry.kind : null}", "badge={null}"),
    (
        "Edit again drops what was typed",
        A + "lore/loreEntryRow.tsx",
        "setDraft((current) => current ?? { text: loreEntry.text });",
        "setDraft({ text: loreEntry.text });",
    ),
    ("Delete sends nothing", A + "lore/loreEntryRow.tsx", 'client.request({ _tag: "DeleteIntel", loreEntryId })', "Promise.resolve()"),
    ("quest row opens nothing", A + "shell/archivedWork.tsx", "onPress={() => onOpen(mission.id)}", "onPress={() => {}}"),
    ("Reopen sends nothing", A + "quests/missionActions.tsx", 'client.request({ _tag: "ReopenMission", missionId: mission.id })', "Promise.resolve()"),
    ("erase asks nothing", A + "realmManagement/archivedRealms.tsx", "onPress: () => setAskedArchivedAt(realm.archivedAt)", "onPress: () => {}"),
    (
        "erase skips the second step",
        A + "realmManagement/archivedRealms.tsx",
        "onPress: () => setAskedArchivedAt(realm.archivedAt)",
        "onPress: () => erase(realm.archivedAt)",
    ),
    ("new name not sent", A + "realmManagement/archivedRealms.tsx", "name: name.trim(), realmId", "realmId"),
]
TESTS = ["apps/app/test/lore", "apps/app/test/shell/archivedWork.test.ts", "apps/app/test/shell/archiveMemory.test.ts"]



def run_tests():
    env = {**os.environ, "NO_COLOR": "1"}
    return subprocess.run(
        ["node", "node_modules/vitest/vitest.mjs", "run", *TESTS], capture_output=True, text=True, env=env
    )


if pathlib.Path(".git").is_dir():
    sys.exit("Run this in a scratch worktree, not in the main checkout: it rewrites source files.")
# A terminated run unwinds through the `finally` below, so the source being mutated is put back.
signal.signal(signal.SIGTERM, lambda *_: sys.exit(143))

unbroken = run_tests()
if unbroken.returncode:
    sys.exit(f"The tests fail before any change:\n{unbroken.stdout}{unbroken.stderr}")

failed = []
for name, path, old, new in MUTATIONS:
    source = pathlib.Path(path)
    original = source.read_text()
    assert original.count(old) == 1, (name, original.count(old))
    try:
        source.write_text(original.replace(old, new))
        result = run_tests()
    finally:
        source.write_text(original)
    # Only a run that reports failed tests counts: a runner that stops early has detected nothing.
    if result.returncode == 0:
        failed.append(name)
        print(name, "MISSED", flush=True)
    elif result.returncode == 1 and re.search(r"Tests .*\d+ failed", result.stdout):
        print(name, "caught", flush=True)
    else:
        failed.append(name)
        print(name, f"ERROR (exit {result.returncode})\n{result.stdout}{result.stderr}", flush=True)
if failed:
    sys.exit(f"Not caught: {', '.join(failed)}")

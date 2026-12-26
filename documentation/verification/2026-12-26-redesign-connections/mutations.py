"""Breaks each behaviour in turn and expects its tests to fail. Run from the repository root; sources are restored."""

import os
import pathlib
import re
import subprocess
import sys

S = "apps/app/src/settings/"
MUTATIONS = [
    ("version left off the line", S + "providerRules.ts", "`Installed and ready, version ${version}`", "`Installed and ready`"),
    ("Add account opens nothing", S + "harnessCards.tsx", 'onPress={() => setAdding("account")}', "onPress={() => {}}"),
    ("Rename left out of the menu", S + "accountRows.tsx", '{ label: "Rename", onPress: () => setName(account.label) },', ""),
    ("ready tile not Connected", "apps/app/src/connectors/connectorWords.ts", 'label: "Connected" }', 'label: "Ready" }'),
    ("search ignored", S + "connectorTiles.tsx", "isConnectorSought(card, typed)", 'isConnectorSought(card, "")'),
    ("search lost on a page", S + "connectorsSection.tsx", "setOpen(page);", 'setOpen(page);\n    setTyped("");'),
    ("tile opens nothing", S + "connectorTiles.tsx", "onPress={() => onOpen(card.id)}", "onPress={() => {}}"),
]
TESTS = ["apps/app/test/settings", "apps/app/test/connectors"]



def run_tests():
    env = {**os.environ, "NO_COLOR": "1"}
    return subprocess.run(
        ["node", "node_modules/vitest/vitest.mjs", "run", *TESTS], capture_output=True, text=True, env=env
    )


unbroken = run_tests()
if unbroken.returncode:
    sys.exit(f"The tests fail before any change:\n{unbroken.stdout}{unbroken.stderr}")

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
        print(name, "MISSED", flush=True)
    elif result.returncode == 1 and re.search(r"Tests .*\d+ failed", result.stdout):
        print(name, "caught", flush=True)
    else:
        print(name, f"ERROR (exit {result.returncode})\n{result.stdout}{result.stderr}", flush=True)

"""Breaks each behaviour in turn and expects its tests to fail. Run from the root of a scratch worktree with its own
`bun install`: it rewrites source files. Exits nonzero unless every mutation is caught."""

import os
import pathlib
import re
import subprocess
import sys

F = "apps/app/src/foundation/"
MUTATIONS = [
    ("large scales nothing", F + "displayPreferenceRules.ts", "large: 1.14", "large: 1"),
    ("sheets left unscaled", F + "themeContext.tsx", "style.textScale === 1 ? faced : scaledSheet(faced, style.textScale)", "faced"),
    ("choice not stored", F + "displayPreference.ts", "deviceStorage.setItem(textSizeKey, textSize);", ""),
    ("compact ignored by the tree", "apps/app/src/shell/realmSidebar/treeRowRules.ts", "{ ...metrics, minHeight: metrics.minHeight - 4 }", "metrics"),
    ("Density offered on a narrow window", "apps/app/src/settings/lookSection.tsx", "{hasSidebar ? (", "{true ? ("),
]
TESTS = ["apps/app/test/foundation", "apps/app/test/settings/lookSection.test.ts", "apps/app/test/shell"]



def run_tests():
    env = {**os.environ, "NO_COLOR": "1"}
    return subprocess.run(
        ["node", "node_modules/vitest/vitest.mjs", "run", *TESTS], capture_output=True, text=True, env=env
    )


if pathlib.Path(".git").is_dir():
    sys.exit("Run this in a scratch worktree, not in the main checkout: it rewrites source files.")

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

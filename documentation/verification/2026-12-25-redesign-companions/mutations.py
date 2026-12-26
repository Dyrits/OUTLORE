"""Breaks the change one way at a time in a scratch worktree and reports whether the editor tests notice.

Run: python3 mutations.py <worktree with the change and `bun install` done>
"""
import os
import pathlib
import re
import subprocess
import sys

root = pathlib.Path(sys.argv[1])
editors = "apps/app/src/editors/"
chain = editors + "presetChain.ts"
rows = editors + "presetChainRows.tsx"
chooser = editors + "presetChooser.tsx"
picker = editors + "companionPicker.tsx"
editor = editors + "presetEditor.tsx"
cases = [
    ("a default effort is named", chain, 'runner.effort === "default" ? null :', "false ? null :"),
    ("the account is never named", chain, "effort, accountNameOf(harnesses, runner)]", "effort]"),
    ("the menu offers every action", chain, ".filter((action) => action.isOffered)", ""),
    ("the menu forgets the Workshop's primary has no account", chain, "canMoveIn(chain, index, index - 1, isPrimaryAccountShown)", "canMoveIn(chain, index, index - 1, true)"),
    ("Change folds instead of unfolding", chain, 'return { chain, open: `chain-${index}` };', "return { chain, open: null };"),
    ("Remove removes nothing", chain, "return { chain: removedFrom(chain, index), open:", "return { chain, open:"),
    ("Move moves nothing", chain, "return { chain: movedIn(chain, index, to), open:", "return { chain, open:"),
    ("Move down moves up", chain, 'action === "up" ? index - 1 : index + 1', "index - 1"),
    ("the unfolded row stays behind", chain, "open: openAfterMove(open, index, to) };", "open };"),
    ("tiles list their models", chooser, "isChainListed && !isTiles && note === null", "isChainListed && note === null"),
    ("tiles say backups", chooser, "{isTiles ? models : summary}", "{summary}"),
    ("a draft's models are not counted", chooser, "(unsaved ?? entry.preset).backups.length", "entry.preset.backups.length"),
    ("no Presets heading", picker, "                    Presets\n", "                    Saved\n"),
    ("the thread's tab draws plain cards", picker, "isTiles={true}", "isTiles={false}"),
    ("rows lose their menu", rows, "accessibilityLabel={`Companion ${index + 1} options`}", 'accessibilityLabel="More"'),
    ("the second line is gone", rows, "{detail}\n                        </Text>", "</Text>"),
    ("a draft companion is not named", editor, "note={isBare ? name : undefined}", "note={undefined}"),
]
def run_tests():
    return subprocess.run(
        ["node", "node_modules/vitest/vitest.mjs", "run", "apps/app/test/editors"], cwd=root, capture_output=True, text=True, env={**os.environ, "NO_COLOR": "1"}
    )


unbroken = run_tests()
if unbroken.returncode:
    sys.exit(f"The tests fail before any change:\n{unbroken.stdout}{unbroken.stderr}")

for name, path, old, new in cases:
    file = root / path
    text = file.read_text()
    if text.count(old) != 1:
        print("SKIPPED", name, "- the text to break is not there once")
        continue
    try:
        file.write_text(text.replace(old, new))
        done = run_tests()
    finally:
        file.write_text(text)
    # Only a run that reports failed tests counts: a runner that stops early has detected nothing.
    if done.returncode == 0:
        print("MISSED", name)
    elif done.returncode == 1 and re.search(r"Tests .*\d+ failed", done.stdout):
        print("CAUGHT", name)
    else:
        print("ERROR", name, f"(exit {done.returncode})\n{done.stdout}{done.stderr}")

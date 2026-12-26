"""Break batch 10's keyboard and focus logic one way at a time and see its tests fail.

Run from a scratch worktree of the end state, with its own bun install: python3 mutations.py <worktree>
"""
import os
import pathlib
import re
import signal
import subprocess
import sys

root = pathlib.Path(sys.argv[1])
git_dirs = subprocess.run(
    ["git", "rev-parse", "--path-format=absolute", "--git-dir", "--git-common-dir"],
    cwd=root, capture_output=True, text=True, check=True,
).stdout.split("\n")
# Only a linked worktree keeps its own Git directory apart from the repository's.
if git_dirs[0] == git_dirs[1]:
    sys.exit("Give a scratch worktree, not the main checkout: this rewrites source files.")
# A terminated run unwinds through the `finally` below, so the source being mutated is put back.
signal.signal(signal.SIGTERM, lambda *_: sys.exit(143))
keys, menu = "apps/app/src/ui/widgetKeys.ts", "apps/app/src/ui/useMenuKeys.ts"
backdrop, picker = "apps/app/src/ui/backdrop.tsx", "apps/app/src/editors/companionPicker.tsx"
tests_of_change = [
    "apps/app/test/ui/widgetKeys.test.ts",
    "apps/app/test/ui/useMenuKeys.test.ts",
    "apps/app/test/quests/renameQuestForm.test.ts",
    "apps/app/test/conversation/openThreadForm.test.ts",
    "apps/app/test/conversation/choiceBubbleViews.test.ts",
    "apps/app/test/editors/companionBody.test.ts",
    "apps/app/test/outposts/newOutpostModal.test.ts",
    "apps/app/test/outposts/outpostChooser.test.ts",
    "apps/app/test/shell/quickOpen.test.ts",
]
mutations = [
    ("Space presses a real button twice", keys, ' && tag === "DIV"', ""),
    ("Space presses again what something nearer took", keys, " && !defaultPrevented", ""),
    ("a tab is left out", keys, '"switch", "tab"', '"switch"'),
    ("every key presses", keys, 'key === " " && ', ""),
    ("a menu in a modal takes the first focus", menu, "if (takesFocus) entries", "if (true) entries"),
    ("a tree menu leaves the focus behind", menu, "if (takesFocus) entries", "if (false) entries"),
    ("a press behind a dialog does nothing", backdrop, "({ onClick });", "({});"),
    ("the Companion button loses its own name", picker, "${effortName(props.effort)}, Companion (model)", "${effortName(props.effort)}"),
    # Added after CodeRabbit's review.
    ("an answer in the owner's words is not said to be chosen", "apps/app/src/conversation/choiceBubbleViews.tsx",
     "accessibilityLabel={`${text}, chosen`}", ""),
    ("a phone is not told the chosen model", "apps/app/src/editors/companionBody.tsx",
     "accessibilityState={{ selected: isChosen }}", ""),
    ("the folder picker's button is a toggle", "apps/app/src/outposts/workspaces.tsx",
     "<Chip onPress={() => setIsPicking(true)}>", "<Chip isSelected={false} onPress={() => setIsPicking(true)}>"),
    ("a flow ended from recovery forgets its opener", "apps/app/src/outposts/newOutpostModal.tsx",
     "  useOpenerFocus();\n", ""),
    ("Quick open's Esc button does nothing", "apps/app/src/shell/quickOpen/quickOpenModal.tsx",
     "onPress={onClose}\n              style={local.escapeButton}", "style={local.escapeButton}"),
]


def tests():
    return subprocess.run(
        ["node", "node_modules/vitest/vitest.mjs", "run", *tests_of_change],
        cwd=root, capture_output=True, text=True, env={**os.environ, "NO_COLOR": "1"},
    )


assert tests().returncode == 0, "the tests fail before any mutation"
caught = 0
for name, path, old, new in mutations:
    file = root / path
    source = file.read_text()
    assert source.count(old) == 1, f"{name}: {source.count(old)} matches"
    try:
        file.write_text(source.replace(old, new))
        run = tests()
        # Only a run that reports failed tests counts: a runner that stops early has detected nothing.
        failed = run.returncode != 0 and re.search(r"Tests\s+\d+ failed", run.stdout) is not None
    finally:
        # A termination that arrives while the source is written back waits until it is whole.
        signal.pthread_sigmask(signal.SIG_BLOCK, {signal.SIGTERM})
        file.write_text(source)
        signal.pthread_sigmask(signal.SIG_UNBLOCK, {signal.SIGTERM})
    caught += failed
    print("caught" if failed else "MISSED" if run.returncode == 0 else "ERROR", name)
print(f"{caught}/{len(mutations)} caught")
sys.exit(0 if caught == len(mutations) else 1)

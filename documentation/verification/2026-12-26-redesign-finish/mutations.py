"""Break batch 10's keyboard and focus logic one way at a time and see its tests fail.

Run from a scratch worktree of the end state, with its own bun install: python3 mutations.py <worktree>
"""
import pathlib
import subprocess
import sys

root = pathlib.Path(sys.argv[1])
keys, menu = "apps/app/src/ui/widgetKeys.ts", "apps/app/src/ui/useMenuKeys.ts"
backdrop, picker = "apps/app/src/ui/backdrop.tsx", "apps/app/src/editors/companionPicker.tsx"
tests_of_change = [
    "apps/app/test/ui/widgetKeys.test.ts",
    "apps/app/test/ui/useMenuKeys.test.ts",
    "apps/app/test/quests/renameQuestForm.test.ts",
    "apps/app/test/conversation/openThreadForm.test.ts",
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
]


def tests():
    return subprocess.run(
        ["node", "node_modules/vitest/vitest.mjs", "run", *tests_of_change], cwd=root, capture_output=True
    ).returncode


assert tests() == 0, "the tests fail before any mutation"
caught = 0
for name, path, old, new in mutations:
    file = root / path
    source = file.read_text()
    assert source.count(old) == 1, f"{name}: {source.count(old)} matches"
    file.write_text(source.replace(old, new))
    try:
        failed = tests() != 0
    finally:
        file.write_text(source)
    caught += failed
    print("caught" if failed else "MISSED", name)
print(f"{caught}/{len(mutations)} caught")

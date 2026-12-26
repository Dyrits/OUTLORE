"""Break Look and feel one way at a time and see its tests fail.

Run from a scratch worktree of the end state (never the checkout under review): python3 mutations.py <worktree>
"""
import os, pathlib, re, subprocess, sys

root = pathlib.Path(sys.argv[1])
section = "apps/app/src/settings/lookSection.tsx"
gallery = "apps/app/src/realms/appearance/themeGalleryRows.tsx"
columns = "apps/app/src/realms/appearance/themeColumns.ts"
tests = [
    "apps/app/test/settings/lookSection.test.ts",
    "apps/app/test/realms/appearance",
]
mutations = [
    ("the gallery always takes five columns", columns, "width === null ? 5 :", "width === null || width > 0 ? 5 :"),
    ("the gallery may take one column", columns, "Math.max(2,", "Math.max(1,"),
    ("a narrow window shows the wide one's rows", section, "{hasSidebar ? (", "{true ? ("),
    ("the layout shows before Adjust", section, "useState(false)", "useState(true)"),
    ("Adjust does not open", section, "onPress={() => setOpen(!isOpen)}", "onPress={() => {}}"),
    ("the replies switch changes nothing", section, "onValueChange={onStreamRepliesChange}", "onValueChange={() => {}}"),
    ("a tile chooses nothing", gallery, "onPress={() => onChange(choice)}", "onPress={() => {}}"),
    ("the chosen tile is not marked", gallery, "aria-pressed={isChosen}", "aria-pressed={false}"),
    ("light or dark changes nothing", section, "onChange={setLook}", "onChange={() => {}}"),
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

# python3 mutate.py <checkout with the change> <throwaway worktree of its base>
# Copies the change into the throwaway worktree, breaks it one way at a time, and expects a test to fail each time.
import os
import shutil
import subprocess
import sys

end, base = sys.argv[1], sys.argv[2]
files = ["apps/app/src/ui/listRow.tsx", "apps/app/src/ui/listRowRules.ts", "apps/app/src/shell/questListRows.tsx",
         "apps/app/test/ui/listRow.test.ts", "apps/app/test/ui/listRowRules.test.ts", "apps/app/test/shell/rowAnatomy.test.ts",
         "apps/app/test/fixtures/renderedButtons.ts"]
for path in files:
    shutil.copy(os.path.join(end, path), os.path.join(base, path))
row = os.path.join(base, "apps/app/src/ui/listRow.tsx")
rules = os.path.join(base, "apps/app/src/ui/listRowRules.ts")
mutations = [
    ("overlay swallows presses", row, '    pointerEvents: "box-none",\n', ""),
    ("overlay not indented", row, "<View style={[local.overlay, indent]}>", "<View style={local.overlay}>"),
    ("action never disabled", row, "              disabled={action.isDisabled}\n", ""),
    ("fold names swapped", row, '${isOpen ? "Collapse" : "Expand"}', '${isOpen ? "Expand" : "Collapse"}'),
    ("fold drawn with nothing to fold", row, "{onToggle === null ? null : (\n            <Pressable", "{fold === null ? null : (\n            <Pressable"),
    ("fold always drawn", row, "const onToggle = fold?.onToggle ?? null;", "const onToggle = fold?.onToggle ?? (() => {});"),
    ("indent step changed", rules, "depth * 18", "depth * 20"),
]
tests = ["apps/app/test/ui/listRow.test.ts", "apps/app/test/ui/listRowRules.test.ts", "apps/app/test/shell/rowAnatomy.test.ts"]
for name, path, old, new in mutations:
    original = open(path).read()
    assert original.count(old) == 1, (name, original.count(old))
    open(path, "w").write(original.replace(old, new))
    result = subprocess.run(["bun", "run", "test", *tests, "--retry=0"], cwd=base, capture_output=True, text=True)
    failed = sorted({line.split(">", 1)[1].strip()[:110] for line in (result.stdout + result.stderr).splitlines() if " FAIL " in line and ">" in line})
    print(f"{name}: exit {result.returncode}, {len(failed)} failing")
    for title in failed[:4]:
        print("   ", title)
    open(path, "w").write(original)
result = subprocess.run(["bun", "run", "test", *tests], cwd=base, capture_output=True, text=True)
print("restored: exit", result.returncode)

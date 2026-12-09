# python3 mutate.py <throwaway worktree of the reviewed revision>
# Verifies the unmodified checkout passes, breaks it one way at a time, and expects a test to fail each time.
import os
import subprocess
import sys

checkout = sys.argv[1]
row = os.path.join(checkout, "apps/app/src/ui/listRow.tsx")
rules = os.path.join(checkout, "apps/app/src/ui/listRowRules.ts")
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
baseline = subprocess.run(["bun", "run", "test", *tests, "--retry=0"], cwd=checkout, capture_output=True, text=True)
assert baseline.returncode == 0, f"unmodified checkout failed baseline tests:\n{baseline.stdout}\n{baseline.stderr}"
for name, path, old, new in mutations:
    original = open(path).read()
    assert original.count(old) == 1, (name, original.count(old))
    try:
        open(path, "w").write(original.replace(old, new))
        result = subprocess.run(["bun", "run", "test", *tests, "--retry=0"], cwd=checkout, capture_output=True, text=True)
        failed = sorted({line.split(">", 1)[1].strip()[:110] for line in (result.stdout + result.stderr).splitlines() if " FAIL " in line and ">" in line})
        print(f"{name}: exit {result.returncode}, {len(failed)} failing")
        for title in failed[:4]:
            print("   ", title)
    finally:
        open(path, "w").write(original)
result = subprocess.run(["bun", "run", "test", *tests], cwd=checkout, capture_output=True, text=True)
print("restored: exit", result.returncode)
assert result.returncode == 0, f"restored checkout failed tests:\n{result.stdout}\n{result.stderr}"

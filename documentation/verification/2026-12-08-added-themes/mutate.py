# python3 -I documentation/verification/2026-12-08-added-themes/mutate.py <checkout>
# Breaks one thing at a time, runs the check that should notice, and puts the file back.
import pathlib
import subprocess
import sys

W = pathlib.Path(sys.argv[1]).resolve()
F = "apps/app/src/foundation/"


def run(name, file, changes, command):
    path = W / file
    original = path.read_text()
    broken = original
    for old, new in changes:
        assert old in broken, (name, old)
        broken = broken.replace(old, new, 1)
    try:
        path.write_text(broken)
        out = subprocess.run(command, cwd=W, shell=True, capture_output=True, text=True)
        lines = [line for line in (out.stdout + out.stderr).splitlines() if " Tests " in line]
        print(name, "| exit", out.returncode, *lines)
    finally:
        path.write_text(original)


added = "bun run test apps/app/test/foundation/addedThemes.test.ts apps/app/test/foundation/themeGallery.test.ts"
run("Tide's dim text is faint", F + "tidePalettes.ts", [('textDim: "#8fb6b7"', 'textDim: "#3f6668"')], added)
run("Parchment tints a state color", F + "parchmentPalettes.ts", [("...stateColors.light,", '...stateColors.light, danger: "#a0522d",')], added)
# Until CHG-0996 this mutation made the accent faint, which the readability test caught through the ring drawn in it; the ring
# has a color of its own now, so a faint accent no longer fails it, and the label that cannot be read on the accent does.
run(
    "Deep Night's label cannot be read on its accent",
    F + "deepNightPalettes.ts",
    [('onAccent: "#080b18"', 'onAccent: "#8ea0ff"')],
    "bun run test apps/app/test/foundation/themeReadability.test.ts",
)
run("the contract forgets Parchment", "packages/contracts/src/realms.ts", [('  "Parchment",\n', "")], "sh documentation/verification/2026-12-08-added-themes/host.sh")

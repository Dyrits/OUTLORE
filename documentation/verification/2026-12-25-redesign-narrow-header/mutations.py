import subprocess, sys, pathlib
root = pathlib.Path(sys.argv[1])
rules = "apps/app/src/conversation/questHeadingRules.ts"
header = "apps/app/src/conversation/threadPaneHeader.tsx"
actions = "apps/app/src/conversation/questActions.tsx"
cases = [
    ("never tight", rules, "width !== null && width < 520", "false"),
    ("tight before measured", rules, "width !== null && width < 520", "width === null || width < 520"),
    ("the width is never heard", header, "setWidth(event.nativeEvent.layout.width)", "setWidth(null)"),
    ("the state keeps its word", header, "isTight ? StateIndicator : StateBadge", "StateBadge"),
    ("Done keeps its word", actions, "hasWords={isWide && !isTight}", "hasWords={isWide}"),
    ("the header never passes it on", header, "isTight={isTight}", "isTight={false}"),
]
for name, path, old, new in cases:
    file = root / path
    text = file.read_text()
    assert text.count(old) == 1, name
    file.write_text(text.replace(old, new))
    done = subprocess.run(["node", "node_modules/vitest/vitest.mjs", "run", "apps/app/test/conversation/questHeadingRules.test.ts", "apps/app/test/conversation/threadPaneHeader.test.ts"], cwd=root, capture_output=True)
    file.write_text(text)
    print("CAUGHT" if done.returncode else "MISSED", name)

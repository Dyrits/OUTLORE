"""Applies one named mutation to the app source, so a run of the tests shows it is noticed.

Usage, from the repository root: python3 documentation/verification/2026-12-13-screen-and-sessions/mutate.py <name>.
Restore with `git checkout -- apps/app/src`. Give `check` as the name to confirm every mutation finds its one match.
"""

import sys

SCREEN = "foundation/screenKind.ts"
SESSION = "terminal/terminalSession.ts"
LINKS = "foundation/hostSession.ts"

MUTATIONS = {
    "phone-screen": (SCREEN, '  if (host.os !== "web") return "phone";\n', ""),
    "phone-terminal": (SCREEN, 'kind === "browser" || kind === "desktop";', 'kind !== "static";'),
    "paired-only": (SCREEN, '(kind: ScreenKind) => kind === "browser" || kind === "phone";', '(kind: ScreenKind) => kind === "browser";'),
    "early-input": (SESSION, "      if (isReady) send(data);\n      else typed.push(data);\n", "      send(data);\n"),
    "replay": (SESSION, "if (next > sequence) {", "if (next >= 0) {"),
    "restart-once": (SESSION, "const state = { hasAutoRestarted,", "const state = { hasAutoRestarted: false,"),
    "exit-once": (SESSION, "      if (hasNotifiedExit) return;\n", ""),
    "size": (SESSION, "Math.min(largestSize.rows, size.rows)", "size.rows"),
    "detach": (SESSION, "      stopTyping();\n      unsubscribe();\n", "      stopTyping();\n"),
    "late-link": (LINKS, "      if (!isWanted) return link.close();\n", ""),
    "stale-refusal": (LINKS, "if (isWanted) fail(error.message);", "fail(error.message);"),
    "directory": (LINKS, "    stopName();\n", ""),
    "link-state": (LINKS, "  read();\n  const unsubscribe", "  const unsubscribe"),
    "link-scheme": ("phone/phoneApps.ts", '"geo:"];', '"geo:", "intent:"];'),
    "dropped-start": ("shell/useStartAndOpenQuest.ts", "pending.current ??= startNow", "pending.current = startNow"),
}


def source_of(name):
    file, old, _ = MUTATIONS[name]
    path = f"apps/app/src/{file}"
    source = open(path).read()
    if source.count(old) != 1:
        sys.exit(f"{name}: expected one match in {path}, found {source.count(old)}")
    return path, source


if sys.argv[1] == "check":
    for name in MUTATIONS:
        source_of(name)
    print(" ".join(MUTATIONS))
else:
    name = sys.argv[1]
    path, source = source_of(name)
    open(path, "w").write(source.replace(MUTATIONS[name][1], MUTATIONS[name][2]))

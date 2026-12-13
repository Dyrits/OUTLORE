"""Applies one named mutation to the app source, so a run of the tests shows it is noticed.

Usage, from the repository root: python3 documentation/verification/2026-12-13-screen-and-sessions/mutate.py <name>.
It refuses to mutate a file that has unstaged changes, and prints the one command that restores the file it mutated.
Give `check` as the name to confirm every mutation finds its one match; that mode changes nothing.
"""

from pathlib import Path
import subprocess
import sys

SCREEN = "foundation/screenKind.ts"
SESSION = "terminal/terminalSession.ts"
LINKS = "foundation/hostSession.ts"

MUTATIONS = {
    "phone-screen": (SCREEN, '  if (host.os !== "web") return "phone";\n', ""),
    "phone-terminal": (SCREEN, 'kind === "browser" || kind === "desktop";', 'kind !== "static";'),
    "paired-only": (SCREEN, '(kind: ScreenKind) => kind === "browser" || kind === "phone";', '(kind: ScreenKind) => kind === "browser";'),
    "use-terminal-phone": ("terminal/useTerminal.tsx", "kind: readScreenKind()", 'kind: typeof window === "undefined" ? "phone" : "browser"'),
    "terminal-fence": ("terminal/terminalShell.ts", "      if (frame.id !== key) return;\n", ""),
    "early-input": (SESSION, "      if (isReady) send(data);\n      else typed.push(data);\n", "      send(data);\n"),
    "replay": (SESSION, "if (next > sequence) {", "if (next >= 0) {"),
    "restart-once": (SESSION, "const state = { hasAutoRestarted,", "const state = { hasAutoRestarted: false,"),
    "exit-once": (SESSION, "      if (hasNotifiedExit) return;\n", ""),
    "size": (SESSION, "Math.min(largestSize.rows, size.rows)", "size.rows"),
    "detach": (SESSION, "      stopTyping();\n      unsubscribe();\n", "      stopTyping();\n"),
    "detach-restart": (SESSION, "        if (shell !== target) return;\n        isRestarting = false;\n        listener().onError(null);", "        isRestarting = false;\n        listener().onError(null);"),
    "late-link": (LINKS, "      if (!isWanted) return link.close();\n", ""),
    "stale-refusal": (LINKS, "if (isWanted) fail(reason instanceof Error ? reason.message : String(reason));", "fail(reason instanceof Error ? reason.message : String(reason));"),
    "directory": (LINKS, "    stopName();\n", ""),
    "directory-stale": (LINKS, "if (isWanted && generation === hostsGeneration) publish.hosts(hosts);", "publish.hosts(hosts);"),
    "link-state": (LINKS, "  read();\n  const unsubscribe", "  const unsubscribe"),
    "link-scheme": ("phone/phoneApps.ts", '"geo:"];', '"geo:", "intent:"];'),
    "dropped-start": (
        "shell/useStartAndOpenQuest.ts",
        "    if (pending.current !== null) return pending.current;",
        "    if (pending.current !== null) return Promise.resolve();",
    ),
}


def source_of(name: str):
    file, old, _ = MUTATIONS[name]
    path = Path("apps/app/src") / file
    source = path.read_text()
    if source.count(old) != 1:
        sys.exit(f"{name}: expected one match in {path}, found {source.count(old)}")
    return path, source


def has_unstaged_changes(path: Path):
    return subprocess.run(["git", "diff", "--quiet", "--", str(path)]).returncode != 0


if len(sys.argv) != 2:
    sys.exit("usage: mutate.py <check|name>")

if sys.argv[1] == "check":
    for name in MUTATIONS:
        source_of(name)
    print(" ".join(MUTATIONS))
else:
    name = sys.argv[1]
    if name not in MUTATIONS:
        sys.exit(f"unknown mutation: {name}")
    path, source = source_of(name)
    if has_unstaged_changes(path):
        sys.exit(f"{path} has unstaged changes that a restore would discard: stage or stash them first")
    path.write_text(source.replace(MUTATIONS[name][1], MUTATIONS[name][2]))
    print(f"restore with: git checkout -- {path}", file=sys.stderr)

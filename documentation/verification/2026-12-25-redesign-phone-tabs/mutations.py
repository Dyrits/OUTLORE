# Breaks one behaviour at a time in the shots worktree and checks that its test file fails; restores each file after.
import subprocess
import sys

if len(sys.argv) != 2:
    sys.exit("usage: mutations.py <a scratch worktree of the repository, with its dependencies installed>")
worktree = sys.argv[1]
root = worktree + "/apps/app/"
mutations = [
    ("widening keeps no island around phone lists", "src/shell/windowView.ts", ' || isPhoneListPlace(place)', '', "phoneShell"),
    ("an Inbox row shows the quest it names", "src/shell/usePhoneViews.ts", ' || questReturn === "chronicle"', '', "usePhoneViews"),
    ("an archived quest goes back to the Archive", "src/shell/location.ts", 'archive: "Archived"', 'archive: "Inbox"', "location"),
    ("an archived quest lights More", "src/shell/phoneShell.ts", 'if (location.questReturn === "archive") return "more";', '', "phoneShell"),
    ("the Inbox names the Borderlands", "src/shell/inboxRules.ts", 'row.outpostId === null ? "Borderlands"', 'row.outpostId === null ? "Outpost"', "inboxRules"),
    ("the Realm row says another Realm needs the owner", "src/shell/phoneRealmRowRules.ts", 'return isAsked ?', 'return !isAsked ?', "phoneRealmRowRules"),
    ("rituals are not listed as quests", "src/shell/phoneListRules.ts", 'mission.ritual === null && ', '', "phoneListRules"),
    ("the Inbox tab says how many wait", "src/shell/phoneTabBar.tsx", None, None, "phoneScreens"),
]
for name, path, old, new, test in mutations:
    text = open(root + path).read()
    if old is None:
        old, new = "waiting`", "`"
    if text.count(old) != 1:
        print("SKIPPED", name, "pattern found", text.count(old), "times"); continue
    open(root + path, "w").write(text.replace(old, new))
    try:
        run = subprocess.run(["node", "node_modules/vitest/vitest.mjs", "run", f"apps/app/test/shell/{test}.test"], cwd=worktree, capture_output=True, text=True, timeout=150)
        summary = " ".join(line.strip() for line in (run.stdout + run.stderr).splitlines() if line.strip().startswith(("Test Files", "Tests ")))
        print("CAUGHT" if run.returncode else "MISSED", "|", name, "|", path, "|", summary)
    finally:
        open(root + path, "w").write(text)

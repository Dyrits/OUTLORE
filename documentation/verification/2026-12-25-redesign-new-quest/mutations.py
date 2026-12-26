"""Breaks each behaviour of CHG-1072 one at a time in a scratch worktree and expects its test to fail.

    python3 mutations.py <scratch worktree>
"""

import os
import subprocess
import sys

root = sys.argv[1]
rules = "apps/app/src/conversation/newQuestRules.ts"
start = "apps/app/src/shell/sidebarStartRules.ts"
slots = "apps/app/src/conversation/newQuestSlots.tsx"
rules_test = ["apps/app/test/conversation/newQuestRules.test.ts"]
slots_test = ["apps/app/test/conversation/newQuestSlots.test.ts"]
start_test = ["apps/app/test/shell/sidebarStartRules.test.ts"]
sidebar_test = ["apps/app/test/shell/realmSidebar.test.ts"]
node = ["node", "node_modules/vitest/vitest.mjs", "run"]

mutations = [
    ("a budget's line hides the screen", rules, 'entry._tag === "BudgetEvent"', "false", rules_test),
    ("any entry keeps the screen", rules, 'entry._tag === "BudgetEvent"', "true", rules_test),
    ("an errand gets the screen", rules, "  parentId === null &&\n", "", rules_test),
    ("a Ritual gets the screen", rules, "  !isRitual &&\n", "", rules_test),
    ("a terminal stays hidden", rules, "  !isTerminalOpen &&\n", "", rules_test),
    ("a queued message keeps the screen", rules, "  messageCount === 0 &&\n", "", rules_test),
    ("a tier marked while unread", rules, "isChosen: preset === chosen,", "isChosen: current === null || preset === chosen,", rules_test),
    ("unread backups read as none", rules, "backups === null\n    ? null", "backups === undefined\n    ? null", rules_test),
    ("empty quests listed", rules, "!mission.isEmpty && ", "", rules_test),
    ("other Outposts listed", rules, "mission.workspaceId === outpostId && ", "", rules_test),
    ("no limit on recent", rules, ".slice(0, recentLimit)", "", rules_test),
    ("the page wins over the open quest", start, "return open === undefined ?", "return shownOutpostId != null || open === undefined ?", start_test),
    ("an unset tier offered", rules, "if (tier === null) return [];", "if (tier === undefined) return [];", rules_test),
    ("a thread without turns gets the screen", rules, "  canTakeTurns &&\n", "", rules_test),
    ("oldest quests first", rules, "  latestFirstOf(\n", "  Array.from(\n", rules_test),
    ("Rituals listed", rules, " && mission.ritual === null", "", rules_test),
    ("the pane takes a Ritual for a quest", slots, "isRitual: detail.mission.ritual !== null,", "isRitual: false,", slots_test),
    ("the pane takes an errand for a quest", slots, "parentId: thread.parentId,", "parentId: null,", slots_test),
    ("the pane ignores who takes turns", slots, "    canTakeTurns,\n    entries", "    canTakeTurns: true,\n    entries", slots_test),
    ("the pane ignores the terminal", slots, "isTerminalOpen: conversation.terminal.panel !== null,", "isTerminalOpen: false,", slots_test),
    ("a card drops its backups", slots, "onPreset({ backups, name, runner })", "onPreset({ backups: [], name, runner })", slots_test),
    ("choices over the box beside a sidebar", slots, "...(hasSidebar ? {", "...(!hasSidebar ? {", slots_test),
    ("no New quest button", "apps/app/src/shell/realmSidebar/sidebarNav.tsx", 'label="New quest"', 'label="Quest"', sidebar_test),
]

# A check that fails before anything is broken catches nothing.
if subprocess.run(node + rules_test + slots_test + start_test + sidebar_test, cwd=root, capture_output=True).returncode != 0:
    sys.exit("the tests fail before any mutation")

missed = 0
for name, path, old, new, paths in mutations:
    file = os.path.join(root, path)
    original = open(file).read()
    if original.count(old) != 1:
        print("SKIPPED", name, "- the text to break is not there once")
        missed += 1
        continue
    open(file, "w").write(original.replace(old, new))
    try:
        result = subprocess.run(node + paths, cwd=root, capture_output=True, timeout=300)
        print("CAUGHT" if result.returncode != 0 else "MISSED", name)
        missed += result.returncode == 0
    finally:
        open(file, "w").write(original)
sys.exit(1 if missed else 0)

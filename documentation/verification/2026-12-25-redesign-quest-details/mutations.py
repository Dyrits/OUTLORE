"""Breaks each decision of CHG-1075 that a test observes, one at a time in a scratch worktree, and expects the tests to
fail.

    python3 mutations.py <scratch worktree>
"""

import os
import subprocess
import sys

root = sys.argv[1]
rules = "apps/app/src/quests/questPanelRules.ts"
menu = "apps/app/src/conversation/questActionRules.ts"
rename = "apps/app/src/quests/useRenameQuest.ts"
spend = "apps/app/src/foundation/spendLabels.ts"
panel = "apps/app/src/quests/questPanel.tsx"
thread = "apps/app/src/conversation/threadPanel.tsx"
form = "apps/app/src/quests/renameQuestDialog.tsx"
tests = [
    "apps/app/test/quests/questPanelRules.test.ts",
    "apps/app/test/quests/questPanel.test.ts",
    "apps/app/test/quests/renameQuestForm.test.ts",
    "apps/app/test/quests/missionTitle.test.ts",
    "apps/app/test/conversation/questActionRules.test.ts",
    "apps/app/test/foundation/labels.test.ts",
]
node = ["node", "node_modules/vitest/vitest.mjs", "run"]

mutations = [
    ("an unread journal says it is empty", rules, "if (journal === null) return undefined;", 'if (journal === null) return "No entries";'),
    ("one entry in the plural", rules, 'return count === 1 ? "1 entry" : `${count} entries`;', "return `${count} entries`;"),
    ("the briefing keeps its blank lines", rules, "const briefing = journal.briefing.trim();", "const briefing = journal.briefing;"),
    ("a failed read says Reading", rules, 'text: error ?? "Reading…"', 'text: "Reading…"'),
    ("a failed read is not an error", rules, "isError: error !== null,", "isError: false,"),
    ("switched-off connectors are named", rules, ".filter((card) => choiceViewOf(card).isOn)", ".filter(() => true)"),
    ("an unconnected connector reads as usable", rules, 'card.state === "NeedsConnecting" ?', 'card.state === "Ready" && false ?'),
    ("three connectors all named", rules, "names.length <= 2 ?", "names.length <= 3 ?"),
    ("no connector installed reads as none on", rules, 'if (cards.length === 0) return "None installed";', ""),
    ("a missing folder reads as present", rules, "if (workspace.isMissing === true)", "if (workspace.isMissing === false)"),
    ("no lore reads as a count", rules, 'if (count === 0) return "No entries";\n  return `${count === 1', "return `${count === 1"),
    ("a money limit reads as none", rules, "if (limits.cost !== null)", "if (limits.cost === null)"),
    ("a Ritual renamed from the menu", menu, "thread.parentId === null && mission.ritual === null) menu.push", "thread.parentId === null) menu.push"),
    ("an errand renamed from the menu", menu, "thread.parentId === null && mission.ritual === null) menu.push", "mission.ritual === null) menu.push"),
    ("the dialog closes on a refusal", rename, 'outcome._tag === "Done" && onDone(),', "onDone(),"),
    ("the soft limit is not said", spend, 'gauge.isSoftLimit === true ? " (soft limit)" : ""', '""'),
    ("a connector still to connect hides behind the count", rules, 'Number(b.state === "NeedsConnecting") - Number(a.state === "NeedsConnecting")', "0"),
    ("the card never hears of a failed read", panel, "<BriefingCard error={journal.error}", "<BriefingCard error={null}"),
    ("the briefing card opens nothing", panel, "journal={journal.data} onOpen={onOpenJournal}", "journal={journal.data} onOpen={() => {}}"),
    ("the Folder row ignores a folder that is gone", thread, "value={folderValueOf(thread.workspace)}", 'value={thread.workspace?.path ?? ""}'),
    ("the Connectors row has no value", panel, "{...(connectorsValue === undefined ? {} : { value: connectorsValue })}", ""),
    ("a Ritual is not named", panel, "const isNamed = sideQuest !== null || mission.ritual !== null;", "const isNamed = sideQuest !== null;"),
    ("no Schedule as a Ritual", panel, "{canSchedule && (", "{!canSchedule && ("),
    ("Save closes whatever the host says", form, 'label="Save" onPress={() => save(draft)}', 'label="Save" onPress={onClose}'),
    ("the form hides a refusal", form, "{error !== null && <Text style={styles.error}>{error}</Text>}", ""),
    ("Enter throws the title away", form, "onSubmitEditing={() => save(draft)}", "onSubmitEditing={onClose}"),
    ("a rename closes nothing", rename, 'outcome._tag === "Done" && onDone(),', "undefined,"),
]

# A check that fails before anything is broken catches nothing.
if subprocess.run(node + tests, cwd=root, capture_output=True).returncode != 0:
    sys.exit("the tests fail before any mutation")

missed = 0
for name, path, old, new in mutations:
    file = os.path.join(root, path)
    original = open(file).read()
    if original.count(old) != 1:
        print("SKIPPED", name, "- the text to break is not there once")
        missed += 1
        continue
    open(file, "w").write(original.replace(old, new))
    try:
        result = subprocess.run(node + tests, cwd=root, capture_output=True, timeout=300)
        print("CAUGHT" if result.returncode != 0 else "MISSED", name)
        missed += result.returncode == 0
    finally:
        open(file, "w").write(original)
sys.exit(1 if missed else 0)

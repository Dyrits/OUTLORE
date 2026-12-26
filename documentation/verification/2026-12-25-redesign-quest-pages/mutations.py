"""Breaks each behaviour of CHG-1074 that a test observes, one at a time in a scratch worktree, and expects the tests
of the lists to fail.

    python3 mutations.py <scratch worktree>
"""

import os
import re
import subprocess
import sys

root = sys.argv[1]
quests = "apps/app/src/shell/channelQuests.tsx"
rituals = "apps/app/src/shell/channelRituals.tsx"
rules = "apps/app/src/shell/channelListRules.ts"
grouped = "apps/app/src/shell/groupedList.tsx"
tabs = "apps/app/src/conversation/paneTabs.tsx"
pane = "apps/app/src/shell/channelPane.tsx"
groups = "apps/app/src/shell/phoneListRules.ts"
card = "apps/app/src/rituals/ritualCard.tsx"
tests = ["apps/app/test/shell/" + name for name in ("channelQuests.test.ts", "channelRituals.test.ts", "channelListRules.test.ts", "channelPane.test.ts", "phoneListRules.test.ts")]
node = ["node", "node_modules/vitest/vitest.mjs", "run"]

mutations = [
    ("another Outpost's and the Rituals listed as quests", quests, 'inOutpostOf(data?.missions ?? [], outpostId, "Quest")', "(data?.missions ?? [])"),
    ("the search does nothing", quests, 'grouping: "status", search });', 'grouping: "status", search: "" });'),
    ("no word for no match", quests, '"No quest has that title."', '""'),
    ("no word for no quest", quests, '"No quests yet."', '""'),
    ("a row opens nothing", quests, "onOpen={() => onOpen(quest.id)}", "onOpen={() => {}}"),
    ("New quest starts nothing", quests, "onPress={() => void start()}", "onPress={() => {}}"),
    ("a row has no menu", quests, "ending.isBusy || ending.pending !== null ? null : (", "true ? null : ("),
    ("the last group says Done", groups, 'done: "Fulfilled",', 'done: "Done",'),
    ("a card per group, so a row that moves is made anew", grouped, "key={key}\n            style={[local.cell", "key={`${section.id}:${key}`}\n            style={[local.cell"),
    ("a done quest offers to be marked done", rules, 'state === "Fulfilled"\n    ?', 'state === "Archived"\n    ?'),
    ("an empty quest is archived", rules, 'isEmpty ? "Delete quest" : "Archive quest"', '"Archive quest"'),
    ("a waiting Ritual says how it runs", rules, 'if (state === "Attention") return "needs you";', ""),
    ("a waiting Ritual keeps its run's mark", rules, 'if (state === "Attention") return "Attention";', ""),
    ("a healthy Ritual is a disc", rules, 'lastRunState : "Fresh";', 'lastRunState : "Resting";'),
    ("an age in long words", rules, "const age = shortAgoOf(lastRunAt, now);", 'const age = "2 hours";'),
    ("never stacked in a narrow column", rules, "isTouch || (width > 0 && width < stackedUnder)", "isTouch"),
    ("New Ritual on a phone", rituals, "newRitualButtonTargetOf({ isTouch, outpostId", "newRitualButtonTargetOf({ isTouch: false, outpostId"),
    ("quests listed as Rituals", rituals, 'inOutpostOf(data?.missions ?? [], outpostId, "Ritual")', "(data?.missions ?? [])"),
    ("an archived Outpost's Ritual can run", rituals, "isBlocked={isArchived}", "isBlocked={false}"),
    ("an archived Outpost's Ritual can switch", rituals, "isDisabled={isArchived}", "isDisabled={false}"),
    ("no word for an archived Outpost", rituals, "{isArchived && <Text", "{false && <Text"),
    ("a refusal says nothing", rituals, "{error !== null && (\n        <Text accessibilityRole", "{error === undefined && (\n        <Text accessibilityRole"),
    ("the unread Rituals say nothing", rituals, "{ritualsError !== null && <Text", "{ritualsError === undefined && <Text"),
    ("Run now is nameless", rituals, "label={`Run now: ${mission.title}`}", ""),
    ("the switch sends nothing", card, "setRitualOn(client, ritual, isOn).then(", "Promise.resolve(isOn).then("),
    ("no count on the tab", tabs, "{count > 0 && <Text", "{count < 0 && <Text"),
    ("no Quests tab on a wide window", pane, '"Quests",\n  "Rituals",', '"Rituals",'),
    ("a row asks nothing before ending work", quests, "<EndingConfirmation ending={ending} />", ""),
    ("rows keyed by their place", grouped, "key={key}\n            style={[local.cell", "key={index}\n            style={[local.cell"),
    ("a quest row without its latest words", quests, "note={questNoteOf(quest)}", 'note=""'),
    ("a quest row without its age", quests, "{shortAgoOf(quest.lastActivityAt, now)}", ""),
    ("the open quest untinted", quests, "isCurrent={isOpen}", "isCurrent={false}"),
    ("Mark as done sends the other ending", quests, 'markDone: () => ending.start("Fulfilled")', 'markDone: () => ending.start("Archived")'),
    ("New quest does not open", quests, "useStartQuest(client, outpostId, onOpen)", "useStartQuest(client, outpostId, () => {})"),
    ("a Ritual row without its last run", rituals, "<Text style={local.age}>{run}</Text>", "null"),
    ("a Ritual row without its schedule", rituals, "note={isStacked ? `${schedule}, ${run}` : schedule}", "note={isStacked ? run : undefined}"),
    ("a phone's Ritual row without its run", rituals, "note={isStacked ? `${schedule}, ${run}` : schedule}", "note={schedule}"),
    ("no controls under a stacked row", rituals, "{isStacked && controls}", ""),
    ("a Ritual row opens nothing", rituals, "onOpen={() => onOpen(mission.id)}", "onOpen={() => {}}"),
    ("the switch writes the first Ritual read", rituals, "rituals?.find((each) => each.missionId === mission.id)", "rituals?.[0]"),
    ("the switch writes back what this window last read", card, "title: latest.title,", "title: ritual.title,"),
    ("the switch is named by the list, not by what it shows", rituals, "(ritual?.isOn ?? card.isOn)", "card.isOn"),
    ("a refused switch says nothing", rituals, "label={switchLabel} onError={setError}", "label={switchLabel} onError={() => {}}"),
    ("Run now runs no Ritual of its own", rituals, "ritualId={card.id}\n      />", 'ritualId={"ritual-dawn" as typeof card.id}\n      />'),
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
    broken = original.replace(old, new)
    open(file, "w").write(broken)
    try:
        result = subprocess.run(node + tests, cwd=root, capture_output=True, text=True, timeout=300, env={**os.environ, "NO_COLOR": "1"})
        # Only a failed test catches a mutation: a runner that broke proves nothing.
        caught = result.returncode != 0 and re.search(r"Tests\s+\d+ failed", result.stdout) is not None
        print("CAUGHT" if caught else "MISSED" if result.returncode == 0 else "BROKE", name)
        missed += not caught
    finally:
        open(file, "w").write(original)
sys.exit(1 if missed else 0)

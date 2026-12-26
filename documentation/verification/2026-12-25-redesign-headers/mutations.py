"""Breaks each behaviour of CHG-1073 that a component test observes, one at a time in a scratch worktree, and expects
that test to fail.

    python3 mutations.py <scratch worktree>
"""

import os
import subprocess
import sys

root = sys.argv[1]
header = "apps/app/src/conversation/threadPaneHeader.tsx"
actions = "apps/app/src/conversation/questActions.tsx"
done = "apps/app/src/ui/doneButton.tsx"
badge = "<StateBadge state={shownStateOf(detail)} />"
new_quest_icon = '<Pressable accessibilityLabel="New quest" accessibilityRole="button" />'
header_test = ["apps/app/test/conversation/threadPaneHeader.test.ts"]
actions_test = ["apps/app/test/conversation/questActions.test.ts"]
node = ["node", "node_modules/vitest/vitest.mjs", "run"]

mutations = [
    ("no state beside the title", header, badge, "", header_test),
    ("the state's word without its mark", header, badge, "<Text>{shownStateOf(detail)}</Text>", header_test),
    ("the state before the title", header, "                {leading}\n                <View style={local.titleWrap}>", "                {leading}\n                " + badge + "\n                <View style={local.titleWrap}>", header_test),
    ("an icon back beside the menu", header, "{ritualRunAction}\n              <QuestActions", "{ritualRunAction}\n              " + new_quest_icon + "\n              <QuestActions", header_test),
    ("never a separator", header, "{chrome != null && hasActions && <HeaderSeparator />}", "", header_test),
    ("Done cannot mark", actions, 'ending.start("Fulfilled");', "return;", actions_test),
    ("Done cannot take the mark back", actions, 'if (isDone) return void', 'if (isDone) return; else if (isDone) return void', actions_test),
    ("the menu cannot archive", actions, 'endQuest: () => ending.start("Archived"),', "endQuest: () => undefined,", actions_test),
    ("the menu cannot start a quest", actions, "newQuest: () => onNewQuest?.(),", "newQuest: () => undefined,", actions_test),
    ("no sheet for a refusal", actions, '<BottomSheet onClose={answers.clearError} title="Send answers to the Outpost">', "<>", actions_test),
    ("Done without its word", header, "<QuestActions {...actionProps} isWide ", "<QuestActions {...actionProps} ", header_test),
    ("the word never drawn", done, "if (hasWords)", "if (!hasWords)", header_test),
    ("an Archive button back", header, "{canResume && (\n                <Pressable onPress={onResume}>", '<Pressable accessibilityLabel="Archive quest" accessibilityRole="button" />\n              {canResume && (\n                <Pressable onPress={onResume}>', header_test),
    ("a separator with nothing to divide", header, "{chrome != null && hasActions && <HeaderSeparator />}", "{chrome != null && <HeaderSeparator />}", header_test),
    ("a Ritual loses its drawing", header, "isBare={thread.parentId === null && detail.mission.ritual === null}", "isBare={thread.parentId === null}", header_test),
    ("an errand loses its drawing", header, "isBare={thread.parentId === null && detail.mission.ritual === null}", "isBare={detail.mission.ritual === null}", header_test),
    ("a quest keeps a drawing", header, "isBare={thread.parentId === null && detail.mission.ritual === null}", "isBare={false}", header_test),
    ("the switch sends nothing", actions, 'void answers.run(() => client.request({ _tag: "SetQuestAnswers", isOn, missionId: mission.id }));', "void isOn;", actions_test),
    ("a failed switch says nothing", actions, "{answers.error !== null && (", "{answers.error === undefined && (", actions_test),
]

# A check that fails before anything is broken catches nothing.
if subprocess.run(node + header_test + actions_test, cwd=root, capture_output=True).returncode != 0:
    sys.exit("the tests fail before any mutation")

missed = 0
for name, path, old, new, paths in mutations:
    file = os.path.join(root, path)
    original = open(file).read()
    if original.count(old) != 1:
        print("SKIPPED", name, "- the text to break is not there once")
        missed += 1
        continue
    broken = original.replace(old, new)
    if new == "<>":
        broken = broken.replace("</BottomSheet>", "</>")
    open(file, "w").write(broken)
    try:
        result = subprocess.run(node + paths, cwd=root, capture_output=True, timeout=300)
        print("CAUGHT" if result.returncode != 0 else "MISSED", name)
        missed += result.returncode == 0
    finally:
        open(file, "w").write(original)
sys.exit(1 if missed else 0)

"""Breaks each behaviour of CHG-1071 one at a time in a scratch worktree and expects its test to fail.

    python3 mutations.py <scratch worktree>
"""

import os
import subprocess
import sys

root = sys.argv[1]
app = "apps/app/src/shell/"
tests = "apps/app/test/shell/"
node = ["node", "node_modules/vitest/vitest.mjs", "run"]
electron = ["node_modules/.bin/electron", "node_modules/vitest/vitest.mjs", "run"]
service_test = ["packages/service/test/work/attentionItems.test.ts"]
service = "packages/service/src/work/attentionItems.ts"

mutations = [
    ("a fence eats a sentence", app + "inboxRowRules.ts", "```[^`\\n]*$/gm", "```[^\\n]*/g", [tests + "inboxRowRules.test.ts"]),
    ("the Borderlands called an Outpost", app + "inboxRowRules.ts", '&& row.outpostId === null ? "Open Borderlands"', '&& row.outpostId === "" ? "Open Borderlands"', [tests + "inboxRowRules.test.ts"]),
    ("a failure marked as a question", app + "inboxRowRules.ts", 'Failure: "Failed",', 'Failure: "Attention",', [tests + "inboxRowRules.test.ts"]),
    ("failed quests left out of Needs you", app + "quickOpen/quickOpenRules.ts", ' || quest.state === "Failed"', "", [tests + "quickOpen/quickOpenNeeds.test.ts"]),
    ("no limit on Needs you", app + "quickOpen/quickOpenRules.ts", ".slice(0, needsLimit)", "", [tests + "quickOpen/quickOpenNeeds.test.ts"]),
    ("the highlight stays on its place", app + "quickOpen/quickOpenRules.ts", "return found === -1 ? index : found;", "return index;", [tests + "quickOpen/quickOpenNeeds.test.ts"]),
    ("Enter named without a keyboard", app + "quickOpen/quickOpenRow.tsx", "{isKeyed && isActive &&", "{isActive &&", [tests + "quickOpen/quickOpenRow.test.ts"]),
    ("the action's drawing lost", app + "quickOpen/quickOpenRowRules.ts", '"open-lore": "book",', '"open-lore": "gear",', [tests + "quickOpen/quickOpenRow.test.ts"]),
    ("an unread row with no words", service, "WHERE id = items.messageId)) AS preview", "WHERE id = NULL)) AS preview", service_test),
    ("a failure with no words", service, "substr(t.failure, 1, ${previewLength})", "NULL", service_test),
    ("all of a message sent", service, "const previewLength = 240;", "const previewLength = 100000;", service_test),
    ("an older host's row says nothing", app + "inboxRowView.tsx", "{preview ?? label}", "{preview}", [tests + "inboxRowView.test.ts"]),
    ("a question with no words", service, "substr(q.summary, 1, ${previewLength}) AS preview", "NULL AS preview", service_test),
]

# A check that fails before anything is broken catches nothing.
for command, paths, extra in (
    (node, sorted({path for m in mutations if m[4] is not service_test for path in m[4]}), {}),
    (electron, service_test, {"ELECTRON_RUN_AS_NODE": "1"}),
):
    if subprocess.run(command + paths, cwd=root, capture_output=True, env={**os.environ, **extra}).returncode != 0:
        sys.exit("the tests fail before any mutation")

for name, path, old, new, paths in mutations:
    file = os.path.join(root, path)
    original = open(file).read()
    if original.count(old) != 1:
        print("SKIPPED", name, "- the text to break is not there once")
        continue
    open(file, "w").write(original.replace(old, new))
    try:
        is_service = paths is service_test
        result = subprocess.run(
            (electron if is_service else node) + paths,
            cwd=root,
            capture_output=True,
            env={**os.environ, **({"ELECTRON_RUN_AS_NODE": "1"} if is_service else {})},
            timeout=300,
        )
        print("CAUGHT" if result.returncode != 0 else "MISSED", name)
    finally:
        open(file, "w").write(original)

"""Applies one named mutation to the app source, so a run of the tests shows it is noticed.

Usage, from the repository root: python3 documentation/verification/2026-12-16-pr49-follow-up/mutate.py <name>.
It refuses to mutate a file that has unstaged changes. Give `check` as the name to confirm every mutation finds its
one match and to list the names; that mode changes nothing.
"""

from pathlib import Path
import subprocess
import sys

MUTATIONS = {
    "highlight": (
        "crest/crestPill.tsx",
        '                displayStyle === "Icons" && isActive && styles.iconButtonActive,\n',
        "",
    ),
    "no-ring": (
        "crest/crestFrame.tsx",
        '  frame: {\n    alignItems: "center",\n',
        '  frame: {\n    alignItems: "center",\n    borderWidth: 1,\n',
    ),
    "back-beside-title": (
        "conversation/threadPaneHeader.tsx",
        'titleRow: { alignItems: "center", flex: 1, flexDirection: "row",',
        'titleRow: { alignItems: "center", flex: 1, flexDirection: "column",',
    ),
    "quest-card-mark": (
        "conversation/replyCard.tsx",
        "<NewReplyCard Icon={NewQuestIcon} ",
        "<NewReplyCard ",
    ),
    "head-button": (
        "shell/columns/columnHostRules.ts",
        'return shown.includes("quest") || shown.at(-1) !== "channel";',
        "return true;",
    ),
    "notch-target": (
        "shell/columns/columnNotches.ts",
        'onNewQuest, () => onReveal("quest")),',
        'onNewQuest, () => onReveal("channel")),',
    ),
    "reveal-keeps-quest": (
        "shell/columns/useColumnGestures.ts",
        "        setColumns((state) => revealedColumn(state, kind)),\n",
        "        (setColumns((state) => revealedColumn(state, kind)), setQuestListShown(true)),\n",
    ),
    "new-realm": (
        "shell/realmSidebar/bottomBar.tsx",
        '      {onAddRealm !== undefined && <BarButton label="New Realm" onPress={onAddRealm} />}\n',
        "",
    ),
    "inbox-sections": (
        "shell/inboxRules.ts",
        'rows: rows.filter((row) => row.kind !== "Unread"), title: "Needs you"',
        'rows: rows.filter((row) => row.kind === "Unread"), title: "Needs you"',
    ),
    "inbox-summary": (
        "shell/inboxRules.ts",
        'return parts.length === 0 ? null : parts.join(", ");',
        'return parts.join(", ") || "All clear";',
    ),
    "inbox-subtitle": ("shell/inboxRules.ts", "Errand: `Errand in ${outpostName}`,", "Errand: outpostName,"),
    "inbox-tone": ("shell/inboxRules.ts", '  Failure: "danger",\n', '  Failure: "warning",\n'),
    "inbox-row": (
        "shell/inboxRowView.tsx",
        "accessibilityLabel={`${row.title}, ${label}, ${subtitle}`}",
        "accessibilityLabel={row.title}",
    ),
    "inbox-empty": (
        "shell/inboxPage.tsx",
        "What needs you and unread messages in this Realm appear here.",
        "",
    ),
}


def source_of(name: str):
    file, old, _ = MUTATIONS[name]
    path = Path("apps/app/src") / file
    source = path.read_text()
    if source.count(old) != 1:
        sys.exit(f"{name}: expected one match in {path}, found {source.count(old)}")
    return path, source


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
    if subprocess.run(["git", "diff", "--quiet", "--", str(path)]).returncode != 0:
        sys.exit(f"{path} has unstaged changes that a restore would discard: stage or stash them first")
    path.write_text(source.replace(MUTATIONS[name][1], MUTATIONS[name][2]))

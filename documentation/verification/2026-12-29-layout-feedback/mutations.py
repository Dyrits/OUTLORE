# Breaks each behavior in a copy of the end state, so that a check can be seen to fail (CHG-1090).
# Usage, from a worktree of the end state: python3 mutations.py <set>, where <set> is unit, live-a or live-b.
# "unit" runs each test, breaks its rule, runs it again and restores it. A live set stays broken, for live-checks.py:
# run each live set in its own fresh worktree.
import pathlib, subprocess, sys

APP = "apps/app/src/"
UNIT = [
    ("panel tabs", APP + "shell/stage/panelTabs.ts", "isOffered(tab, subject) && !added.includes(tab)", "isOffered(tab, subject)", "apps/app/test/shell/stage/panelTabs.test.ts"),
    ("sole model", APP + "editors/modelMenuRules.ts", "backups.length === 0 &&", "", "apps/app/test/editors/modelMenuRules.test.ts"),
    ("quest menu", APP + "shell/questContextRules.ts", "    done,\n", "", "apps/app/test/shell/questContextRules.test.ts"),
    ("outpost menu", APP + "shell/realmSidebar/outpostContextRules.ts", "act.pin(!isPinned)", "act.pin(isPinned)", "apps/app/test/shell/realmSidebar/outpostContextRules.test.ts"),
    ("companions by width", APP + "shell/companionsPlaceRules.ts", 'return "workshop";', "return null;", "apps/app/test/shell/companionsPlaceRules.test.ts"),
    ("outpost on show", APP + "shell/realmSidebar/outpostContextRules.ts", "? channelId === outpostId", "? channelId !== outpostId", "apps/app/test/shell/realmSidebar/outpostContextRules.test.ts"),
    ("quest kept on resize", APP + "shell/companionsPlaceRules.ts", "if (isQuestOpen) return null;", "", "apps/app/test/shell/companionsPlaceRules.test.ts"),
    ("row tints", APP + "foundation/rowTints.ts", "${colors.text}0f", "${colors.text}00", "apps/app/test/foundation/rowTints.test.ts"),
    ("rename closes", APP + "outposts/useRenameOutpost.ts", 'outcome === "Renamed" || outcome === "Unchanged"', 'outcome !== "Duplicate"', "apps/app/test/outposts/useRenameOutpost.test.ts"),
    ("lore fields", APP + "lore/loreRows.ts", '"Strength"', '"Force"', "apps/app/test/lore/loreRows.test.ts"),
    ("light outlines", APP + "foundation/readableTokens.ts", 'isOutlineHeld || ink !== "edge"', 'ink !== ""', "apps/app/test/foundation/readableTokens.test.ts"),
    ("Realms moved to Neutral", "packages/service/src/core/neutralThemeMigrations.ts", "IN ('Iskios', 'One')", "IN ('One')", "packages/service/test/core/neutralThemeMigration.test.ts"),
    ("connector logos", APP + "settings/connectorLogos.ts", "  github:", "  gitghub:", "apps/app/test/settings/connectorLogos.test.ts"),
]
LIVE = {
    "live-a": [
        ("C1", APP + "shell/stage/addTabMenu.tsx", "tabs.map((name) => ({", "tabs.slice(tabs.length).map((name) => ({"),
        ("C3", APP + "editors/useModelMenu.tsx", "onOrderOfUse={onOrderOfUse}", "onOrderOfUse={() => {}}"),
        ("C4", APP + "shell/realmSidebar/realmSidebar.tsx", "            Outlore\n", "            Sidebar\n"),
        ("C4 realms", APP + "crest/crestSwitcher.tsx", "isChecked: realm.key === activeKey,", ""),
        ("C6", APP + "shell/questContextMenu.tsx", "ending.isBusy || ending.pending !== null\n", "quest.id !== null\n"),
        ("C7", APP + "foundation/rowTints.ts", "${colors.text}0f", "${colors.text}00"),
        ("C9", APP + "settings/settingsParts.tsx", 'if (section.id === "companions") return null;', ""),
        ("C11", APP + "lore/useEscapeToClose.ts", "close.current();", ""),
        ("C12", APP + "usage/usagePage.tsx", 'columns: { flexDirection: "row"', 'columns: { flexDirection: "column"'),
        ("C13", APP + "settings/connectorLogos.ts", "  github: {", "  gitghub: {"),
    ],
    "live-b": [
        ("C2", APP + "editors/useModelMenu.tsx", "const isOffered = openCompanions !== null", "const isOffered = openCompanions === null"),
        ("C5", APP + "shell/realmSidebar/outpostContextRules.ts", '{ label: "Rename…", onPress: act.rename, startsGroup: true },', ""),
        ("C8", APP + "foundation/neutralPalettes.ts", 'page: "#ffffff",', 'page: "#fdf6e3",\n    //'),
        ("C8 ground", APP + "foundation/neutralPalettes.ts", 'ground: "#f1f1ef",', 'ground: "#fdf6e3",'),
        ("C10", APP + "shell/companionsPlaceRules.ts", 'return "workshop";', "return null;"),
    ],
}


def broken(path, old, new):
    file = pathlib.Path(path)
    source = file.read_text()
    assert old in source, f"{path}: nothing to break: {old!r}"
    file.write_text(source.replace(old, new, 1))
    return source


if sys.argv[1] == "unit":
    caught = 0
    for name, path, old, new, test in UNIT:
        command = ["node", "node_modules/vitest/vitest.mjs", "run", test]
        before = subprocess.run(command, capture_output=True, text=True, timeout=300)
        assert before.returncode == 0, f"{test} fails before the mutation:\n{before.stdout}{before.stderr}"
        source = broken(path, old, new)
        try:
            run = subprocess.run(command, capture_output=True, text=True, timeout=300)
        finally:
            pathlib.Path(path).write_text(source)
        caught += run.returncode != 0
        print(("CAUGHT " if run.returncode else "MISSED ") + name)
    print(f"{caught} of {len(UNIT)} mutations caught")
    sys.exit(0 if caught == len(UNIT) else 1)
for claim, path, old, new in LIVE[sys.argv[1]]:
    broken(path, old, new)
    print("broke", claim, path)

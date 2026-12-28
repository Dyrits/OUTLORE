# Breaks each behavior in a copy of the end state and confirms a check fails (CHG-1088).
# Usage: python3 mutations.py <copy>            runs the unit-test mutations, one at a time, and restores the file.
#        python3 mutations.py <copy> --ui       breaks four behaviors at once, for live-checks.py to catch.
#        python3 mutations.py <copy> --revert   puts those four back.
import pathlib, re, subprocess, sys

ROOT = pathlib.Path(sys.argv[1])
S = "apps/app/src/"
T = "apps/app/test/"
M = [
 ("M1 the panel's own way back counts as a channel press", S+"shell/stage/stage.tsx", "    markOwnChannelRequest();\n", "", T+"shell/stage/stage.test.ts"),
 ("M2 covered views unmount", S+"shell/stage/panelBody.tsx", "  return (\n    <View style={isShown ? local.shown : local.hidden}>", "  if (!isShown) return null;\n  return (\n    <View style={isShown ? local.shown : local.hidden}>", T+"shell/stage/stage.test.ts"),
 ("M3 a channel press keeps the Details tab", S+"shell/stage/usePanelState.ts", '        setExpanded(false);\n        setTab("Quests");', "        setExpanded(false);", T+"shell/stage/stage.test.ts"),
 ("M4 Escape taken whatever has it", S+"shell/stage/sideFocus.ts", "      if (!isEscapeForPanel(sighting)) return;\n", "", T+"shell/stage/sideFocus.test.ts"),
 ("M5 focus not kept in the panel", S+"shell/stage/sideFocus.ts", "    document.getElementById(frameId)?.focus();\n  }, [view, frameId]);", "  }, [view, frameId]);", T+"shell/stage/sideFocus.test.ts"),
 ("M6 archived errands counted as needing the owner", S+"shell/stage/stageRules.ts", " && thread.isArchived !== true && needsOwner", " && needsOwner", T+"shell/stage/stageRules.test.ts"),
 ("M7 the panel may be narrower than 380", S+"shell/stage/stageRules.ts", "return Math.max(minPaneWidth, Math.min(chosen ?? opened, room - minPaneWidth));", "return Math.min(chosen ?? opened, room - minPaneWidth);", T+"shell/stage/stageRules.test.ts"),
 ("M8 errands of the whole quest listed", S+"conversation/errandRoster.ts", "    .filter((thread) => pathAbove(parents, thread.id).includes(rootId));", "    .filter((thread) => thread.parentId !== null);", T+"conversation/errandRoster.test.ts"),
 ("M9 sidebar pinned whatever was chosen", S+"foundation/sidebarPreferenceRules.ts", 'storedPin === null ? storedMode === null : storedPin === "true"', 'storedPin === null || storedPin === "true"', T+"foundation/sidebarPreferenceRules.test.ts"),
 ("M10 opening a quest leaves the panel hidden", S+"shell/stage/usePanelState.ts", "      setPanelShown(true);\n      setTab(\"Quests\");\n", "      setTab(\"Quests\");\n", T+"shell/stage/stage.test.ts"),
]
UI = [
 ("conversation/commentViews.tsx", "  if (count === 0) return null;\n  return (\n    <View style={shared.inlineRow}>", "  if (count >= 0) return null;\n  return (\n    <View style={shared.inlineRow}>"),
 ("conversation/paneThread.tsx", "          thread.isArchived === true ? (", "          thread.isArchived === null ? ("),
 ("shell/stage/usePanelState.ts", "  useEffect(() => rememberSidePanelHidden(!isPanelShown), [isPanelShown]);\n", "  useEffect(() => {}, [rememberSidePanelHidden]);\n"),
 ("shell/stage/stageRules.ts", "  const isDocked = windowWidth >= dockFrom && isSidebarShownDocked;", "  const isDocked = windowWidth >= 1400 && isSidebarShownDocked;"),
]

if "--ui" in sys.argv or "--revert" in sys.argv:
    for path, old, new in UI:
        f = ROOT / S / path
        before, after = (new, old) if "--revert" in sys.argv else (old, new)
        text = f.read_text()
        assert before in text, path
        f.write_text(text.replace(before, after, 1))
    raise SystemExit(0)

survivors = []
for name, path, old, new, test in M:
    f = ROOT / path
    original = f.read_text()
    assert old in original, name
    try:
        f.write_text(original.replace(old, new, 1))
        out = subprocess.run(["node", "node_modules/vitest/vitest.mjs", "run", test], cwd=ROOT, capture_output=True, text=True)
    finally:
        f.write_text(original)
    summary = re.findall(r"^ +Tests +.*$", out.stdout + out.stderr, re.M)
    # A mutation counts as caught only when tests ran and one failed; a runner that did not start proves nothing.
    # Vitest says "no tests" when a file could not be collected.
    verdict = "NOT RUN" if not summary or "no tests" in summary[-1] else "caught" if out.returncode and "failed" in summary[-1] else "NOT CAUGHT"
    if verdict != "caught":
        survivors.append(name)
    print(name, "->", verdict, "|", summary[-1].strip() if summary else "no summary")
raise SystemExit(1 if survivors else 0)

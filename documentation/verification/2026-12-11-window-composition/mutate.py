"""Applies one named mutation to the app source, so a run of the tests shows it is noticed.

Usage, from the repository root: python3 documentation/verification/2026-12-11-window-composition/mutate.py <name>. Restore with `git checkout -- apps/app/src`.
Run as `python3 documentation/verification/2026-12-11-window-composition/mutate.py check` to confirm every mutation still finds its one match.
"""

import sys

MUTATIONS = {
    "form-wide": ("shell/windowLayers.ts", "isShown: !isUnderPlace && !hasForm", "isShown: !isUnderPlace"),
    "place-wide": ("shell/windowLayers.ts", 'isUnderPlace ? view.place : null', "null"),
    "starter": ("shell/windowLayers.ts", "isShown: !hasForm && !isStartingHere", "isShown: !hasForm"),
    "form-channel": ("shell/windowLayers.ts", "isOnChannel && !hasQuest && !hasForm", "isOnChannel && !hasQuest"),
    "parked-quest": ("shell/windowView.ts", "return workshopReturn?.openMission == null ? null : questOf(workshopReturn, workshopReturn.openMission);", "return null;"),
    "parking": ("shell/parkedLayer.tsx", "isShown ? local.fill : local.parked", "local.fill"),
    "jump-left": ("shell/chronicleJump.ts", "return wasShown || (", "return ("),
    "jump-errands": ("shell/chronicleJump.ts", 'view.openMission === jump.missionId && view.errandsRequest === null', "view.openMission === jump.missionId"),
    "cover-order": ("shell/phoneShell.ts", """  { close: { target: null, type: "ritualForm" }, isUp: ({ ritualForm }) => ritualForm !== null, shouldHideBar: true },
""", ""),
    "workshop": ("shell/location.ts", 'place === "Settings" && openMission === null;', 'place === "Settings";'),
    "pinned-side": ("shell/columns/sidebarStance.ts", 'placement === "pinned" ? input.side : "left"', '"left"'),
    "tucked": ("shell/columns/sidebarStance.ts", 'if (windowWidth < dockFrom) return "floating";\n', ""),
    "hotkey": ("shell/columns/sidebarStance.ts", 'mode === "overlay" ? "toggle-pin" : "toggle-rail"', '"toggle-rail"'),
    "frame-width": ("shell/columns/sidebarStance.ts", "frame.isDocked ? frame.sidebarWidth : chosen.sidebarWidth", "chosen.sidebarWidth"),
}


def source_of(name):
    file, old, _ = MUTATIONS[name]
    path = f"apps/app/src/{file}"
    source = open(path).read()
    if source.count(old) != 1:
        sys.exit(f"{name}: expected one match in {path}, found {source.count(old)}")
    return path, source


name = sys.argv[1]
if name == "check":
    for each in MUTATIONS:
        source_of(each)
    print(" ".join(MUTATIONS))
else:
    path, source = source_of(name)
    _, old, new = MUTATIONS[name]
    open(path, "w").write(source.replace(old, new))

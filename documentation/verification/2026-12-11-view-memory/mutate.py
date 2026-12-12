"""Applies one named mutation to the app source, so a run of the tests shows it is noticed.

Usage, from the repository root: python3 documentation/verification/2026-12-11-view-memory/mutate.py <name>. Restore with `git checkout -- apps/app/src`.
Run as `python3 documentation/verification/2026-12-11-view-memory/mutate.py check` to confirm every mutation still finds its one match.
"""

import sys

MUTATIONS = {
    "forget": ("shell/columns/useColumnMemory.ts", "if (isErrandLeftOf(before, saved.current)) {", "if (isErrandLeftOf(before, before)) {"),
    "reopen": ("shell/columns/columnMemory.ts", "    now.missionId === before.missionId &&\n    now.openCount === before.openCount\n", "    now.missionId === before.missionId\n"),
    "unloaded": ("shell/columns/columnMemory.ts", "open.questId === null || open.errandThreadId === null\n        ? earlier.errandByQuest\n        : errandsKeptOf(earlier.errandByQuest, open.questId, `${open.errandThreadId}`),", "open.questId === null\n        ? earlier.errandByQuest\n        : errandsKeptOf(earlier.errandByQuest, open.questId, open.errandThreadId),"),
    "archived": ("shell/errandMemory.ts", "thread.id === errand && thread.isArchived !== true", "thread.id === errand"),
    "phone-forget": ("shell/usePhoneViews.ts", "isQuestItself ? null : `${shown}`", "`${shown}`"),
    "recent": ("shell/useRecentQuestRecord.ts", "recordRecentQuest(hostKey, `${missionId}`);", ""),
    "one-start": ("shell/useStartAndOpenQuest.ts", "    if (pending.current) return;\n", ""),
    "refusal": ("shell/useStartQuest.ts", "setFailure(messageOf(reason));", "setFailure(null);"),
    "json": ("foundation/storedJson.ts", "  } catch {\n    return null;\n  }", "  } catch (error) {\n    throw error;\n  }"),
    "same-quest": ("shell/location.ts", 'id: null, missionId, type: "thread" });', 'id: missionId, type: "quest" });'),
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

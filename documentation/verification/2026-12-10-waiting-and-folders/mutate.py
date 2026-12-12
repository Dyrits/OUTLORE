"""Applies one named mutation to the service source, so a run of the tests shows it is noticed.

Usage, from the repository root: python3 documentation/verification/2026-12-10-waiting-and-folders/mutate.py <name>. Restore with `git checkout -- packages/service/src`.
Run as `python3 documentation/verification/2026-12-10-waiting-and-folders/mutate.py check` to confirm every mutation still finds its one match.
"""

import sys

MUTATIONS = {
    "archived": ("work/ownerWaiting.ts", "AND (w.id IS NULL OR w.archived_at IS NULL)", ""),
    "channel": ("work/ownerWaiting.ts", """AND ${isQuestKindOf(sql, "owner")}
    AND""", "AND"),
    "inbox": ("work/ownerWaiting.ts", "AND m.chronicler_channel IS NOT NULL", "AND 0"),
    "held": ("work/threadStatus.ts", "AND ${thread}.blocker IS NOT NULL", "AND ${thread}.blocker = 'Budget'"),
    "failed": ("work/threadStatus.ts", """`${thread}.state = 'Failed'`""", """`${thread}.state = 'Stopped'`"""),
    "history": ("lore/loreStoreMaintenance.ts", "WHERE h.intel_id NOT IN (SELECT id FROM intels)\n      AND ${isLastChangeOf(sql)}\n      AND (", "WHERE 0 AND ("),
    "empty": ("work/realmLifecycle.ts", "yield* eraseRealmLore(realmId, []);", ""),
    "lore": ("work/realmLifecycle.ts", "yield* eraseRealmLore(realmId, outpostIds);", ""),
    "chronicler": ("connectors/connectorStore.ts", 'isQuestKindOf(sql, "chronicler")} AS isChronicler', 'isQuestKindOf(sql, "companion")} AS isChronicler'),
    "ring": ("connectors/connectorChoiceCards.ts", 'from "../quests/index.ts";', 'from "../quests/index.ts";\nimport "../work/index.ts";'),
}


def source_of(name):
    file, old, _ = MUTATIONS[name]
    path = f"packages/service/src/{file}"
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

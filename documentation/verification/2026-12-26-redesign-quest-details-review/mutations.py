import pathlib, subprocess
M = [
 ("dismissible while saving", "apps/app/src/quests/renameQuestDialog.tsx", "isBusy={rename.isPending} ", ""),
 ("draft kept across rename", "apps/app/src/quests/renameQuestDialog.tsx", "key={title} ", ""),
 ("Cancel saves", "apps/app/src/quests/renameQuestDialog.tsx", 'label="Cancel" onPress={onClose}', 'label="Cancel" onPress={() => save(draft)}'),
 ("Cancel live while saving", "apps/app/src/quests/renameQuestDialog.tsx", '<Button isDisabled={isPending} isPrimary={false}', '<Button isPrimary={false}'),
 ("refresh error dropped", "apps/app/src/quests/questPanelRules.ts", 'refreshError: error, text: briefing', 'refreshError: null, text: briefing'),
 ("refresh error not drawn", "apps/app/src/quests/briefingCard.tsx", '{refreshError !== null && (', '{refreshError === "never" && ('),
]
tests = ["apps/app/test/quests/briefingCard", "apps/app/test/quests/renameQuestForm", "apps/app/test/quests/questPanelRules"]
for name, path, old, new in M:
    p = pathlib.Path(path); s = p.read_text(); assert s.count(old) == 1, (name, s.count(old))
    p.write_text(s.replace(old, new))
    r = subprocess.run(["node", "node_modules/vitest/vitest.mjs", "run", *tests], capture_output=True)
    p.write_text(s)
    print(name, "caught" if r.returncode else "MISSED")

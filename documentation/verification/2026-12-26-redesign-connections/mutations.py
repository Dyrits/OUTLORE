"""Breaks each behaviour in turn and expects its tests to fail. Run from the repository root; sources are restored."""

import pathlib
import subprocess

S = "apps/app/src/settings/"
MUTATIONS = [
    ("version left off the line", S + "providerRules.ts", "`Installed and ready, version ${version}`", "`Installed and ready`"),
    ("Add account opens nothing", S + "harnessCards.tsx", 'onPress={() => setAdding("account")}', "onPress={() => {}}"),
    ("Rename left out of the menu", S + "accountRows.tsx", '{ label: "Rename", onPress: () => setName(account.label) },', ""),
    ("ready tile not Connected", "apps/app/src/connectors/connectorWords.ts", 'label: "Connected" }', 'label: "Ready" }'),
    ("search ignored", S + "connectorTiles.tsx", "isConnectorSought(card, typed)", 'isConnectorSought(card, "")'),
    ("search lost on a page", S + "connectorsSection.tsx", "setOpen(page);", 'setOpen(page);\n    setTyped("");'),
    ("tile opens nothing", S + "connectorTiles.tsx", "onPress={() => onOpen(card.id)}", "onPress={() => {}}"),
]
TESTS = ["apps/app/test/settings", "apps/app/test/connectors"]

for name, path, old, new in MUTATIONS:
    source = pathlib.Path(path)
    original = source.read_text()
    assert original.count(old) == 1, (name, original.count(old))
    source.write_text(original.replace(old, new))
    try:
        result = subprocess.run(["node", "node_modules/vitest/vitest.mjs", "run", *TESTS], capture_output=True)
    finally:
        source.write_text(original)
    print(name, "caught" if result.returncode else "MISSED", flush=True)

"""Break the Workshop's navigation, list and notes one way at a time and see their tests fail.

Run from a scratch worktree of the end state (never the checkout under review): python3 mutations.py <worktree>
"""
import os, pathlib, re, subprocess, sys

root = pathlib.Path(sys.argv[1])
notes = "apps/app/src/shell/workshopNotes.ts"
phone = "apps/app/src/shell/phoneShell.ts"
location = "apps/app/src/shell/location.ts"
sections = "apps/app/src/settings/settingsSections.ts"
screen = "apps/app/src/shell/phoneWorkshop.tsx"
parts = "apps/app/src/settings/settingsParts.tsx"
tests = [
    "apps/app/test/shell/workshopNotes.test.ts",
    "apps/app/test/shell/phoneWorkshop.test.ts",
    "apps/app/test/shell/phoneShell.test.ts",
    "apps/app/test/shell/location.test.ts",
    "apps/app/test/settings/settingsSections.test.ts",
    "apps/app/test/settings/settingsParts.test.ts",
]
mutations = [
    ("only a harness that says it is signed in counts", notes, 'account.signIn !== "SignedOut"', 'account.signIn === "SignedIn"'),
    ("a harness with no account read does not count", notes, 'accounts.length === 0 || ', ''),
    ("an uninstalled harness counts", notes, 'problem === null && ', ''),
    ("a switched-off connector counts", notes, ' && connector.isEnabled', ''),
    ("an unconnected connector counts", notes, 'connector.state === "Ready" && ', ''),
    ("remote access off reads as on", notes, 'return remote.isEnabled ?', 'return true ?'),
    ("one device is named in the plural", notes, 'count === 1 ? one : several', 'several'),
    ("the default permissions are not said", notes, 'permissionMode === undefined\n', 'true\n'),
    ("the Realm is not named", notes, 'realms: facts.realmName,', 'realms: "",'),
    ("a section is not named in the top bar", phone, 'return settingsSection === null ? "Workshop" : settingsSectionOf(settingsSection).label;', 'return "Workshop";'),
    ("the permissions are not named", phone, 'if (isPermissionsOpen) return "Permissions";', ''),
    ("Back leaves the Workshop from a section", phone, 'location.place === "Settings" && location.settingsSection !== null', 'false'),
    ("Back skips the permissions", phone, 'if (location.isPermissionsOpen) return', 'if (false) return'),
    ("a section is kept once the owner leaves", location, 'selectedMission: null,\n      settingsSection: null,', 'selectedMission: null,'),
    ("Reserves is listed on the phone", sections, '"limits", "updates"', '"limits", "reserves", "updates"'),
    ("a section is missing from the phone's list", sections, '["defaults", "messaging"]', '["defaults"]'),
    ("the Realm name is not read into the notes", screen, "realmName: activeRealm.name,", 'realmName: "",'),
    ("the permissions are not read into the notes", screen, "permissionMode: currentOf(settings)?.defaultPermissionMode,", "permissionMode: undefined,"),
    ("a card title is a first heading", parts, 'aria-level={2} style={local.title}', "style={local.title}"),
    ("a failed read is still said as current", notes, "error === null ? data : null", "data"),
    ("a row opens nothing", screen, 'onPress={() => onChoose(id)}', 'onPress={() => {}}'),
    ("harnesses are not read into the notes", screen, 'harnesses: currentOf(harnesses),', 'harnesses: null,'),
    ("remote access is not read into the notes", screen, '    remote: currentOf(remote),\n  };', '    remote: null,\n  };'),
    ("connectors are not read into the notes", screen, '    connectors: currentOf(connectors),\n    harnesses', '    connectors: null,\n    harnesses'),
]
env = {**os.environ, "NO_COLOR": "1"}
command = ["node", "node_modules/vitest/vitest.mjs", "run", *tests]
if subprocess.run(command, cwd=root, capture_output=True).returncode != 0:
    sys.exit("the tests fail before any mutation")
caught = 0
for name, path, old, new in mutations:
    file = root / path
    original = file.read_text()
    assert original.count(old) == 1, (name, original.count(old))
    file.write_text(original.replace(old, new))
    try:
        run = subprocess.run(command, cwd=root, capture_output=True, text=True, timeout=200, env=env)
        failed = run.returncode != 0 and re.search(r"Tests\s+\d+ failed", run.stdout) is not None
        caught += failed
        print("CAUGHT" if failed else "MISSED" if run.returncode == 0 else "BROKE", name)
    finally:
        file.write_text(original)
print(f"{caught}/{len(mutations)} caught")

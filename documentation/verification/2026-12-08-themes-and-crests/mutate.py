# Breaks one thing at a time, runs the check that should notice, and puts the file back.
# Usage, on a clean checkout that is not the one being worked in: python3 -I <this file> <checkout>
import pathlib
import subprocess
import sys

root = pathlib.Path(sys.argv[1]).resolve()
mutations = [
    ("C2 a radius changes", "apps/app/src/foundation/themeStyle.ts", "radii: { lg: 8, md: 6,", "radii: { lg: 8, md: 7,", "apps/app/test/foundation/themeStyle.test.ts"),
    ("C3 a Custom theme is not rewritten", "packages/service/src/core/realmGalleryMigrations.ts", "AND json_extract(theme_json, '$._tag') = 'Custom'", "AND json_extract(theme_json, '$._tag') = 'Nothing'", "packages/service/test/core/realmGalleryMigration.test.ts"),
    ("C4 the fallback initial is lost", "apps/app/src/crest/crestArtRules.ts", 'return first === undefined ? "?" : first.toLocaleUpperCase();', 'return "";', "apps/app/test/crest"),
    ("C7 the watch declaration is ignored", "packages/service/src/remote/screens.ts", "let isWatching = options.isWatching === true;", "let isWatching = false;", "packages/service/test/remote/watchLink.test.ts"),
    ("C7 a declared watch link counts as a device", "packages/service/src/remote/screens.ts", "? options.sessions.addWatcher(send)\n", "? options.sessions.add(send, options.source.deviceId ?? null)\n", "packages/service/test/remote/screens.test.ts"),
    ("C7 a watcher may ask anything", "packages/service/src/remote/screens.ts", "return watchOnlyMessage;", "return null;", "packages/service/test/remote/screens.test.ts"),
    ("C8 a watch link pings like a full one", "packages/relay/src/keepAlive.ts", "watchKeepAliveMillis = 120_000", "watchKeepAliveMillis = 25_000", "packages/relay/test/keepAlive.test.ts"),
    ("C9 the phone app watches", "apps/app/src/realms/hostWatch.ts", "if (input.isMobileApp) return [];", "", "apps/app/test/realms/hostWatch.test.ts"),
]
for name, path, old, new, test in mutations:
    file = root / path
    original = file.read_text()
    assert original.count(old) == 1, (name, old)
    try:
        file.write_text(original.replace(old, new))
        run = subprocess.run(["bun", "run", "test", test], cwd=root, capture_output=True, text=True)
        lines = [line.strip() for line in (run.stdout + run.stderr).splitlines() if line.strip().startswith("Tests ")]
        print(f"{name}: exit {run.returncode} {lines}")
    finally:
        file.write_text(original)

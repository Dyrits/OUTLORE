# Breaks, one at a time, what the phone and narrow-header dot tests and the shipped-Crest tests cover, and shows the
# test fails (CHG-0990). Usage, from the repository root of a clean checkout used for nothing else:
#   python3 -I documentation/verification/2026-12-08-dot-and-crests/mutate.py .
# Each file is restored after its run.
import subprocess
import sys

root = sys.argv[1]
mutations = [
    ("phone app reads no Inbox again", "apps/app/src/realms/useLiveNeedsOwner.ts",
     'followedClientOf({ client, hostKey, isReachable })',
     'followedClientOf({ client: null, hostKey, isReachable })', "apps/app/test/realms/liveNeedsOwnerPhone.test.ts"),
    ("no dot on the narrow header", "apps/app/src/shell/topBar.tsx",
     'realm.hasAttention === true && <AttentionMark', 'false && <AttentionMark', "apps/app/test/shell/narrowTopBar.test.ts"),
    ("header does not say needs you", "apps/app/src/shell/topBar.tsx",
     '`${realm.name}, needs you`', 'realm.name', "apps/app/test/shell/narrowTopBar.test.ts"),
    ("Crest 6 missing from the art", "apps/app/src/crest/art/crestArt.generated.ts",
     '\n  6: "', '\n  1006: "', "apps/app/test/crest/crestArtSet.test.ts"),
]
for name, path, old, new, test in mutations:
    full = f"{root}/{path}"
    original = open(full, "rb").read()
    text = original.decode()
    assert text.count(old) == 1, (name, old)
    try:
        open(full, "w").write(text.replace(old, new))
        run = subprocess.run(["bun", "run", "test", test], cwd=root, capture_output=True, text=True)
        lines = [line.strip() for line in (run.stdout + run.stderr).splitlines() if line.strip().startswith("Tests ")]
        print(f"{name}: exit {run.returncode} {lines}")
    finally:
        open(full, "wb").write(original)

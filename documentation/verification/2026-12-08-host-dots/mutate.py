# Breaks the code each Crest-dot test covers, one change at a time, and shows the test fails (realm-workspaces task 56).
# Usage, from the repository root: python3 documentation/verification/2026-12-08-host-dots/mutate.py .
# Each file is restored after its run; run it on a clean checkout so `git status` can confirm that.
import subprocess
import sys

root = sys.argv[1]
mutations = [
  ("count includes Unread", "packages/contracts/src/inbox.ts", 'inbox.rows.filter((row) => row.kind !== "Unread").length', 'inbox.rows.length', "apps/app/test/realms/liveNeedsOwner.test.ts"),
  ("phone app reads Inboxes", "apps/app/src/realms/liveNeedsOwner.ts", 'input.isMobileApp || !input.isReachable', '!input.isReachable', "apps/app/test/realms/liveNeedsOwner.test.ts"),
  ("no reread after a change", "apps/app/src/realms/liveNeedsOwner.ts", 'const unsubscribe = client.subscribe(readAll, "ReadInbox");', 'const unsubscribe = () => {};', "apps/app/test/realms/liveNeedsOwner.test.ts"),
  ("other client's counts kept", "apps/app/src/realms/useLiveNeedsOwner.ts", 'followed === null || live.client !== followed', 'followed === null', "apps/app/test/realms/liveNeedsOwner.test.ts"),
  ("watched count kept for the selected host", "apps/app/src/realms/realmWatchState.ts", '  counts.delete(hostKey);\n  failures.delete(hostKey);\n  return {\n    failedHosts: failedHostsWith(state.failedHosts, hostKey', '  failures.delete(hostKey);\n  return {\n    failedHosts: failedHostsWith(state.failedHosts, hostKey', "apps/app/test/realms/realmStoreWatch.test.ts"),
  ("no reason in the label", "apps/app/src/crest/crestPillRealms.ts", '...(failure === null ? {} : { failure }),', '', "apps/app/test/crest/crestAttention.test.ts"),
  ("dot never drawn on the pill", "apps/app/src/crest/crestPill.tsx", 'realm.hasAttention === true && <AttentionMark', 'false && <AttentionMark', "apps/app/test/crest/crestAttention.test.ts"),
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

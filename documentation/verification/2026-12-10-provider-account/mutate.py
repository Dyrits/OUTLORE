"""Applies one named mutation to the service source, so a run of the tests shows it is noticed.

Usage, from the repository root: python3 mutate.py <name>. Restore with `git checkout -- packages/service/src`.
"""

import sys

MUTATIONS = {
    "key": ("work/turnRunner.ts", "keyAccount: launch.keyAccount,", "keyAccount: null,"),
    "restart": (
        "work/heldAccountKeys.ts",
        "versions.set(accountId, (versions.get(accountId) ?? 0) + 1);",
        "versions.set(accountId, versions.get(accountId) ?? 0);",
    ),
    "unreadable": (
        "work/turnRunner.ts",
        "if (problem !== null) {",
        "if (problem !== null && launch.configDirectory === null) {",
    ),
    "removed": ("work/providerAccount.ts", '?? "Removed account";', '?? "";'),
    "probe": ("work/planLimits.ts", "const report = isKeyed ? null", "const report = isKeyed && !isKeyed ? null"),
    "drop": ("work/accounts.ts", "(yield* HeldAccountKeys).drop(accountId);", "yield* HeldAccountKeys;"),
    "own": (
        "work/providerAccount.ts",
        "return row?.label ?? (yield* readStoredHostName);",
        "return yield* readStoredHostName;",
    ),
    "recovery": ("work/turnRecovery.ts", "  yield* recoverThreadStates;\n", ""),
    "captured": ("harness/claude.ts", "request.keyAccount?.readCurrent()?.version", "request.keyAccount?.version"),
    "unresolved": ("harness/claude.ts", "      resolvedFolder,\n", "      resolvedFolder: cwd,\n"),
}

name = sys.argv[1]
file, old, new = MUTATIONS[name]
path = f"packages/service/src/{file}"
source = open(path).read()
if source.count(old) != 1:
    sys.exit(f"{name}: expected one match in {path}, found {source.count(old)}")
open(path, "w").write(source.replace(old, new))

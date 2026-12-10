#!/usr/bin/env python3
"""Breaks one thing the proof covers, in the checkout it is run from. Use a throwaway worktree."""

import sys

WORK = "packages/service/src/work/"

MUTATIONS = {
    "wake": (
        "commands.ts",
        "apply(withWakes(gathered.value.followUps, gathered.followUps.threadsToWake))",
        "apply(gathered.value.followUps)",
    ),
    "savepoint": (
        "recordedWakes.ts",
        "    const wakes = new Set<string>();\n    return operation.pipe(",
        "    return Effect.serviceOption(RecordedWakes).pipe(Effect.flatMap((outer) => {\n"
        "    const wakes = outer._tag === \"Some\" ? outer.value : new Set<string>();\n"
        "    return operation.pipe(",
    ),
    "replay": (
        "commandOutcomes.ts",
        "const followUps = withWakes(done.followUps, yield* RecordedWakes);",
        "const followUps = done.followUps;",
    ),
    "channel": (
        "missions.ts",
        "channelSettings?.backups ?? JSON.stringify(startRunner.backups)",
        "JSON.stringify(startRunner.backups)",
    ),
    "chronicler": ("missions.ts", "quest.isOpenedByGuildmaster === true ? 1 : 0", "0"),
    "anchor": ("missions.ts", "${quest.anchorMessageId ?? null})", "${null})"),
    "takeover": ("questsHandlers.ts", "          takeoverRealmId,\n", "          null,\n"),
    "order": (
        "questsHandlers.ts",
        "yield* readTakeoverRealm(start.workspacePath, start.realmId ?? null)",
        "null",
    ),
    "errand": ("errandRecording.ts", "const backups = opening.backups === null ? parent.backups : JSON.stringify(opening.backups);", "const backups = parent.backups;"),
    "combine": (
        "followUps.ts",
        "[...nested.map((done) => done.followUps), { ...noFollowUps, ...further }]",
        "[{ ...noFollowUps, ...further }]",
    ),
}

name, old, new = MUTATIONS[sys.argv[1]]
path = WORK + name
with open(path) as file:
    source = file.read()
assert source.count(old) == 1, f"{path}: expected one match for {old!r}"
source = source.replace(old, new)
if sys.argv[1] == "savepoint":
    ending = "value) => unchanged(value, { threadsToWake: [...wakes] })),\n    );\n  });"
    assert source.count(ending) == 1, "recordedWakes.ts: the end of gatherWakes moved"
    source = source.replace(ending, ending[: -len("\n  });")] + "\n  }));\n  });")
with open(path, "w") as file:
    file.write(source)

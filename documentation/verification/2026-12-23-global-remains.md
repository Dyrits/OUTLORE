# Proof: what only the closed conversation used is removed

- **Verdict:** proven
- **Work:** working tree on 730e7cc9, branch `iterate/prune-global-remains` (CHG-1062)
- **Agreement:** CHG-1061 closed the conversation; these fields, arguments and instructions served only it
- **Environment:** Linux, the service tests under Electron with the fake harness, the rest under Node
- **Date:** 2026-12-23

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | A Reply carries no outpost and no Realm, and the two tools take no outpost, origin or (for `suggest_mission`) tier | the diff | proven |
| C2 | The assistant's instructions no longer ask for any of them | the diff | proven |
| C3 | A call that still names one is accepted | agents with older context | proven |
| C4 | The rest behaves as before | existing behavior | proven |

## Evidence

### C1 to C3

- **Check:** the script below, run with `bun <script> <repository root>`.
- **Shown able to fail:** before and after. In a worktree of 730e7cc9 with its own install, the three lists hold `outpostPath`, `realmId`, `outpost`, `origin` and `tier`, and the three phrases are all present. On the end state none is.
- **Result:**

```text
ReplyToMessage _tag accountId effort harness messageId model requestId text
suggest_mission missions text title
create_ritual effort harness instruction model schedule tier title
instructions say "as outpost to suggest_mission": false
instructions say "leave outpost and tier out": false
instructions say "leave outpost and origin out": false
suggest_mission still takes an old call: true
create_ritual still takes an old call: true
```

- **Reproduced:** by the same agent; the end state gave the same output twice.

The script:

```ts
const root = process.argv[2];
const contracts = await import(`${root}/packages/contracts/src/index.ts`);
const { errandToolDefinitions } = await import(`${root}/packages/service/src/work/errandToolDefinitions.ts`);
const { ritualToolDefinitions } = await import(`${root}/packages/service/src/work/ritualToolDefinitions.ts`);
const { guildmasterInstructionsOf } = await import(`${root}/packages/service/src/harness/instructions.ts`);
console.log("ReplyToMessage", Object.keys(contracts.ReplyToMessage.fields).join(" "));
console.log("suggest_mission", Object.keys(errandToolDefinitions.suggest_mission.schema.fields).join(" "));
console.log("create_ritual", Object.keys(ritualToolDefinitions.create_ritual.schema.fields).join(" "));
const text = guildmasterInstructionsOf("gm-1", true);
for (const phrase of ["as outpost to suggest_mission", "leave outpost and tier out", "leave outpost and origin out"])
  console.log(`instructions say "${phrase}":`, text.includes(phrase));
const { Schema, Exit } = await import(`${root}/node_modules/effect/dist/index.js`).catch(async () => await import(`${root}/packages/service/node_modules/effect/dist/index.js`));
const passes = (schema, args) => Exit.isSuccess(Schema.decodeUnknownExit(schema)(args));
console.log("suggest_mission still takes an old call:", passes(errandToolDefinitions.suggest_mission.schema, { text: "t", title: "t", outpost: "x", tier: "Heavy" }));
console.log("create_ritual still takes an old call:", passes(ritualToolDefinitions.create_ritual.schema, { instruction: "i", title: "t", schedule: { _tag: "Hourly", hours: 1 }, outpost: "x", origin: "y" }));
```

### C4

| Check | Command | Result |
| --- | --- | --- |
| Service tests | `ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run packages/service --retry=0` | 324 files passed, 5 skipped; 2664 tests passed, 57 skipped |
| App, desktop, contracts, controller, channel, relay | `node node_modules/vitest/vitest.mjs run` on those folders | 372 files; 2927 passed, 7 skipped |
| Typecheck | `bunx tsc --noEmit` in the four typed packages | pass |
| Lint | `npx biome check` | 6 warnings and 1 info, as before |

## Not proven

None of the claims. Not run: a real harness and the running app.

## New files

None.

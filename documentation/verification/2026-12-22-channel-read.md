# Proof: a channel on screen is marked read

- **Verdict:** proven for the web app
- **Work:** `3f5f991` to the branch's end (C6 covers the refactor made after `884563d`)
- **Agreement:** CHG-0569 (reading a conversation clears its unread) and candidate 1 of the [architecture review](../architecture-audit/architecture-audit-2026-12-22-0145.html)
- **Environment:** Linux container; Expo web export driven by Playwright (Chromium) at 1600x900 and 390x844, with a `window.outlore` stand-in, against a throwaway service on the fake harness
- **Date:** 2026-12-22

## Claims

Each row of the driven run posts a message, then reads the channel's unread rows from the service (`ReadInbox`).

| # | Claim | Verdict |
| --- | --- | --- |
| C1 | A channel on screen is marked read, on a wide and on a phone window | proven |
| C2 | It is not read while another screen or another of its tabs is up, Companions included, and is read on the way back | proven |
| C3 | It is not read in a column folded away, and is read when the column returns | proven |
| C4 | It is not read under a layer parked over it on the phone | proven |
| C5 | The reading hook does nothing while any surface around it is off screen | proven |
| C6 | A quest opened by a Reply under a channel message still opens over the channel, after that effect moved to its own hook | proven |
| C7 | It is not read while the budget editor covers it, and is read when the editor closes | proven |

## Evidence

### Unread rows, before and after

| Step | Before, wide and phone | After |
| --- | --- | --- |
| Away from the channel | 1 | 1 |
| Channel on screen | 1 | 0 |
| History tab up, new message | 1 | 1 |
| Back on the conversation | 1 | 0 |
| Companions tab up, new message | 1 | 1 |
| Back on the conversation | 1 | 0 |
| Wide: channel column folded, then brought back | 1, 1 | 1, 0 |
| Phone: quest open over the channel, then back | 1, 1 | 1, 0 |

No page errors in any run. Screenshots of the same step: [before](2026-12-22-channel-read/before-wide.png), [after](2026-12-22-channel-read/after-wide.png).

### Shown able to fail

Each mutant was made in a separate worktree, one at a time.

| Mutant | What the check read |
| --- | --- |
| No fix (the starting commit) | 1 on every step (C1) |
| Another tab counts as the conversation | 0 with History up, expected 1 (C2) |
| The Companions tab counts as the conversation | 0 with Companions up, expected 1 (C2) |
| A column that is away counts as shown | 0 with the column folded, expected 1 (C3) |
| A parked layer counts as shown | 0 with the quest over the channel, expected 1 (C4) |
| The hook ignores the surface | both tests of `shownThreadsRead.test.ts` fail; both pass unbroken (C5) |
| The call to `useOpenNewlyAnchoredQuest` dropped | phone: 0 at "a quest open over the parked channel", the refactored build reads 1 (C6) |
| Without the editor condition (the code as first reviewed) | 0 with the budget editor up, expected 1; with it, 1 and then 0 once closed (C7, `budget.js`, wide window) |

### Reproduced

By the same agent, from fresh service data: the fixed build was driven twice with the same readings, and the starting commit and the two surface mutants were built and driven again. C6 was run once, on the phone size, and C7 once on each build, on the wide size.

## Regressions

| Check | Command | End state |
| --- | --- | --- |
| App tests | `node node_modules/vitest/vitest.mjs run apps/app` | 297 files, 2302 passed, 4 skipped |
| Desktop tests | `node node_modules/vitest/vitest.mjs run apps/desktop` | 25 files, 182 passed, 3 skipped |
| Typecheck | `bunx tsc --noEmit` in `apps/app`, `bunx tsc -p apps/desktop` | pass |
| Lint | `npx biome check` | 6 warnings and 1 info, in files this work does not change |

The service and shared packages are unchanged, so their suites were left to CI.

## Not proven

None for the web app. Not run: the Electron window, a phone device, and a live model.

## Reproduce

Playwright is not a dependency of this repository, and the drivers run from `/tmp/drive`, so Node must find it from there: `npm install --prefix /tmp/drive playwright` and `/tmp/drive/node_modules/.bin/playwright install chromium`, unless it is installed globally on `NODE_PATH`.

```sh
cp documentation/verification/2026-12-22-channel-read/scratch-serve.ts.txt packages/service/scratch-serve.ts
bun build packages/service/scratch-serve.ts --target=node --format=esm --external node-pty --outfile apps/desktop/dist/scratch-serve.mjs
rm packages/service/scratch-serve.ts
mkdir -p /tmp/drive && cp documentation/verification/2026-12-22-channel-read/drive.js.txt /tmp/drive/drive.js
(cd apps/app && CI=1 bunx expo export --platform web --clear --output-dir /tmp/web)
# Start each run from empty data; the service writes its address to /tmp/drive/endpoint.
rm -rf /tmp/drive/data /tmp/drive/endpoint
ELECTRON_RUN_AS_NODE=1 SCRATCH_DIR=/tmp/drive/data node_modules/.bin/electron apps/desktop/dist/scratch-serve.mjs &
# Wait for the service to write its address; stop here if it died.
for i in $(seq 1 60); do [ -f /tmp/drive/endpoint ] && break; sleep 0.5; done
[ -f /tmp/drive/endpoint ] && kill -0 $! || { echo "the service did not start"; exit 1; }
node /tmp/drive/drive.js /tmp/web desktop   # or phone
# The budget editor case, on empty data again:
cp documentation/verification/2026-12-22-channel-read/budget.js.txt /tmp/drive/budget.js
node /tmp/drive/budget.js /tmp/web desktop
node node_modules/vitest/vitest.mjs run apps/app/test/conversation/shownThreadsRead.test.ts
```

## New files

`apps/app/test/conversation/shownThreadsRead.test.ts`, and the two scripts and screenshots beside this proof.

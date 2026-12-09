# Proof: the needs-you dot on the phone and narrow header, and the owner's 500 Crests

A follow-up to the [proof of batches 4 and 5](2026-12-08-themes-and-crests.md): it settles that record's claim C12 as far as a browser can, and replaces its "no dot" gap and its phone check.

- **Date:** 2026-12-08
- **Starting commit:** `4189d6b2`
- **End state:** `f5cfee55`
- **Agreement:** CHG-0990
- **Overall verdict:** **not proven.** The automated claims are proven; nothing was seen on the running desktop or Android app.

## Claims

| | Claim | Verdict |
| --- | --- | --- |
| C1 | The whole workspace typechecks, lints and tests, and the web and Android bundles build with the artwork | proven |
| C2 | The phone app reads the connected computer's Inboxes and counts again after a change | proven with a fake host and the phone platform flag stubbed |
| C3 | The narrow header's Crest carries the dot, and is named "needs you", only when its Realm needs the owner | proven in server-rendered markup; the look is awaiting human judgment |
| C4 | The app ships 500 Crests, Crest 6 among them, with allowed elements and unique ids only | proven |
| C5 | Each shipped Crest draws as the set's original does, in Chromium | proven: see below |
| C6 | The Crests and the dot look and work right in the running desktop and Android apps | unproven: no live run, no phone, no `bun run package` |

## Evidence

Run from the repository root of a checkout at `f5cfee55` with packages installed.

### C1

```bash
bun run typecheck
```

All 7 workspaces exit 0.

```bash
bunx biome check .
```

No errors; 6 warnings and 1 info, in files this work did not change.

```bash
bun run test
```

631 files and 5,284 tests passed; 4 files and 28 tests skipped.

```bash
cd apps/app && out=$(mktemp -d) && bun x --no-install expo export --platform web --output-dir "$out/web" && bun x --no-install expo export --platform android --output-dir "$out/android"
```

Both exit 0.

### C2, C3, C4: shown able to fail

The two dot tests failed before the code was written.
Run in a checkout used for nothing else, because it edits source files and puts them back:

```bash
python3 -I documentation/verification/2026-12-08-dot-and-crests/mutate.py .
```

All 4 breakages make their test run exit 1.
The [host-dots breakages](2026-12-08-host-dots/mutate.py) lost the one that expected the phone to read nothing; the other 6 still fail their tests.

### C5

A throwaway page served on this Mac drew each of the 500 shipped SVGs and its original from the owner's set into a 64 px canvas.
All 500 decoded, none came out blank, and no Crest differed from its original in more than 1.4% of its pixels (a pixel counting as different when a channel was off by more than 48 of 255).
The page is not kept: it needs the owner's set, which is outside the repository.
This is Chromium's drawing only; Android draws through `react-native-svg` and was not tried.

## For the owner

Use throwaway data: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`.

1. Pick a Crest from the gallery, and look at it in the sidebar's bottom bar, the top bar, Quick open and the narrow side menu.
2. Narrow the window under 820 px with a pending approval in the Realm in view: the header's Crest carries the dot.
3. On the phone: the Crests draw, the gallery scrolls smoothly, and a pending approval lights the dot in the header and at the foot of the side menu.

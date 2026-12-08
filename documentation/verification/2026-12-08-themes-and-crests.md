# Proof: themes, Crest numbers and attention from other computers (batches 4 and 5)

This is the record of tasks [52](../capabilities/realm-workspaces/tasks/52-close-batch-4.md) and [57](../capabilities/realm-workspaces/tasks/57-measure-and-close-batch-5.md) for the work as one branch.

- **Date:** 2026-12-08
- **Starting commit:** `14a3c479` (batches 1 to 3 and `main` merged, batches 4 and 5 approved)
- **End state:** `b2b0dd68`
- **Overall verdict:** **not proven.** The automated claims are proven; nothing was seen on a running app, a second computer or Android, and the owner's Crest artwork is not in the repository.

## Claims

| | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | The whole workspace typechecks, lints and tests, and the web and Android bundles build | tasks 44 to 57 | proven |
| C2 | Corner radii, outline width and fonts come from the theme with the values they had | task 44 | proven for the values; the look is awaiting human judgment |
| C3 | Migration `0089` gives each Realm Crest 6, turns a Custom theme into its base and leaves earlier migrations' results alone | task 49 | proven on test stores |
| C4 | With no artwork in the build, a Crest draws as the Realm's first letter | task 46 | proven in server-rendered markup; the look is awaiting human judgment |
| C5 | A theme is chosen by pressing its preview and applies at once | task 50 | proven in an offscreen window with a fake client ([record](2026-12-08-theme-gallery.md)) |
| C6 | Deep Night, Tide and Parchment pass the contrast floors | task 51 | proven ([record](2026-12-08-added-themes.md)); keeping them is the owner's judgment |
| C7 | A watch link is sent only its answers and Realm views from the moment it opens, may ask nothing else, and is not counted as a connected device | task 53, decision record 0034 | proven on a local relay and loopback |
| C8 | A watch link pings every 120 s and makes no direct channel | task 54 | proven |
| C9 | Desktop and web watch the other paired computers; the phone app watches none | task 55 | proven with fake hosts |
| C10 | A Crest carries a dot when its Realm needs the owner | task 56 | proven in markup ([record](2026-12-08-host-dots.md)); two real computers not tried |
| C11 | The cost of a quiet watch link is measured | task 57 | proven on the local Node relay only ([record](2026-12-08-host-dots.md)); the Cloudflare cost is unproven |
| C12 | The owner's 500 Crests draw by number | task 46 | unproven: the set is not on this Mac and is not committed |
| C13 | Everything above works in the running desktop and Android apps | specification | unproven: no live run, no phone, no `bun run package` |

## Evidence

Run from the repository root of a checkout at `b2b0dd68` with packages installed (`sh .agents/worktree-setup.sh && bun install --frozen-lockfile` in a worktree).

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

629 files and 5,281 tests passed; 4 files and 28 tests skipped.

```bash
cd apps/app && out=$(mktemp -d) && bun x --no-install expo export --platform web --output-dir "$out/web" && bun x --no-install expo export --platform android --output-dir "$out/android"
```

Both exit 0.

### C2, C3, C4, C7, C8, C9: shown able to fail

Run in a checkout used for nothing else, because it edits source files and puts them back:

```bash
python3 -I documentation/verification/2026-12-08-themes-and-crests/mutate.py .
```

All 8 breakages make their test run exit 1.

### C5, C6, C10

Each linked record names its own commands and breakages. After the review moved and renamed code, the breakage scripts were updated:

```bash
python3 -I documentation/verification/2026-12-08-host-dots/mutate.py .
```

```bash
python3 -I documentation/verification/2026-12-08-theme-gallery/mutate.py . "$(mktemp -d)"
```

```bash
python3 -I documentation/verification/2026-12-08-added-themes/mutate.py .
```

## For the owner

Use throwaway data: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`.

1. Walk the sidebar, the columns and the Workshop in both looks: radii, outlines and fonts as before.
2. Give a Realm a theme from the gallery, in Realm settings, in the Workshop and in Create Realm. Say whether to keep Deep Night, Tide and Parchment, and whether the themes can be told apart.
3. After the Crests are added: pick one, and look at it in the sidebar's bottom bar, the top bar, Quick open and the narrow side menu.
4. With a second paired computer: a pending approval there lights its Crest's dot, switching shows the request, and turning that computer off dims its Crest with the reason.
5. On the phone: the themes and the Crests, and no dot.
6. On the deployed relay: leave a watch link quiet for some minutes and see whether it is closed; read the request count.
7. `bun run package` and its launch check.

## Known gaps

- On Iskios, Rosé Pine, Flexoki and Tokyo Night in the dark look, the accent ring of the Realm in use is under 3:1 against some surfaces.
- If a computer of the same release drops a watch link before answering it, the check of its release opens a normal connection for a moment, which is sent the replies being written then.
- The narrow header's Crest and the phone's Crests carry no dot; the agreement does not settle either.
- When a watch link opens, a Realm view can still be pushed just before the answer that carries it: one message more than needed.
- `2026-12-08-added-themes/host.sh` exits 0 even when its tests fail, because it pipes them into `grep`: read its output.

## Reproduction

A fresh agent that had not seen the implementation reran this record in a separate worktree at `b2b0dd68` on 2026-12-08.

- C1 matched: typecheck, Biome, 629 files and 5,281 tests, both bundles.
- All breakages of the four scripts were noticed. Two are noticed by their output, not by their exit code: the theme gallery's "a press chooses nothing", and the added themes' "the contract forgets Parchment".
- The linked records were written at earlier commits, so some of their counts are now higher (and the gallery shows ten previews, not seven).
- Watch-link measurement, short form (`MEASURE_IDLE_MINUTES=2.2 MEASURE_OFFLINE_SECONDS=270`, [results](2026-12-08-themes-and-crests/measurement-after-review.json)): it passed. Since the [cost record](2026-12-08-host-dots.md) was measured, the review's changes removed one message at opening (host to relay: 4, not 5), so its day of an open quiet link is 727 messages, not 728. The other phases match. The 30-minute form was not rerun.

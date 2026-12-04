# Wrap-up proof: the update fixes merged with the 0.3.1 design

Date: 2026-12-04. Starting commit: `469105e4` (origin/main). End state: the merge of `iterate/update-fixes` (`ae86122f`) into `iterate/dev-hot-reload` (`a06bd321`).
The behaviors themselves are proved in [the update fixes proof](2026-12-04-update-fixes/README.md) and [the development server proof](2026-12-03-dev-hot-reload.md); this record covers the combined tree and the launcher's renames made by the wrap-up review.
Environment: the owner's Mac (macOS, Darwin 25.6), Bun 1.4.3.

| # | Claim | Evidence | Can the check fail | Verdict |
| --- | --- | --- | --- | --- |
| 1 | The combined tree typechecks, lints and passes the tests | `bun run typecheck` exit 0 in 7 workspaces; `bunx biome check .` exit 0 with 6 warnings and 1 note; `bun run test`: 562 test files passed, 7 skipped; 4,819 tests passed, 80 skipped | The new tests of each update fix fail with the fix taken out (update fixes proof) | proven for the checks run |
| 2 | The desktop and web builds succeed | `bun run build` in `apps/desktop` exit 0; `CI=1 EXPO_OFFLINE=1 bunx --no-install expo export --platform web` in `apps/app` exit 0 | A build error exits non-zero | proven |
| 3 | The merged launcher opens the window once its server listens, without `CI`, relaunches on a package source change, ends when the window closes and frees its port | `bash documentation/verification/2026-12-04-wrap-up-merge/launcher-copy.sh "$PWD"`, [output](2026-12-04-wrap-up-merge/launcher-copy.log): real Expo, a copy of the launcher on port 8097, a stand-in for Electron, a throwaway data folder and a no-op build | The same script reports "NO" for opening and relaunch when the launcher does not start (seen on a taken port) | proven with the stand-ins |
| 4 | The launcher refuses a port already in use | A run beside the owner's own development server, which held 8081, stopped with "Port 8081 is already in use"; that server was left running | The run on a free port starts (claim 3) | proven |
| 5 | Links and anchors in the changed documents resolve | `python3 -I documentation/verification/2026-12-04-wrap-up-merge/links.py`: 0 broken | It reported 4 dead anchors before they were fixed (standards review), and one dead path from the merged branch, fixed with this record | proven |

Claim 3 runs outside a thread's sandbox, where file watching works.

Unproven: a visible window and a saved interface change on the merged tree (the interface's reload was proved on `76bb8d21`, and the launcher's change since is a rename and one shared kill helper); everything the update fixes proof lists (a real Android phone, a packaged Mac app updating, Windows, Linux, a real release run).
Overall: not fully proven, because of the unproven items above.

## Reproduction

A fresh-context reviewer, given this file, reran it on 2026-12-04 at `42dfc554`: claims 1 to 5 matched. It also showed claim 3's script failing with its port held, claim 5's script failing on injected dead links, and the window's address answering when the stand-in started. It did not take the update fixes out again for claim 1.

Gaps it noted, left as they are:

- Claim 4 has no command in the table. The reviewer repeated it with `bun scripts/dev.ts` in `apps/desktop`, a stand-in Electron and an empty throwaway data folder: refused, exit 1, nothing launched.
- `launcher-copy.sh` exits 0 even when it fails: read its printed lines, and `ended on close: yes` means nothing unless `opened: yes`.
- `launcher-copy.log` was tidied by hand (throwaway paths replaced).
- This machine runs Bun 1.4.3, below the 1.4.4 `package.json` asks for.
- Claim 5 covers only links in changed documents; the repository holds older broken links, as many before the merge as after.

## Commit ids changed before the first push

After this proof and its reproduction, the unpushed commits were rewritten to remove material from a research note (CHG-0953), and the ids above were moved to the new ones. `git diff` between the old and the new tip showed no difference under `apps`, `packages`, `.github`, `.githooks`, `.agents/hooks`, `package.json` and `bun.lock`: the code proved here is unchanged.

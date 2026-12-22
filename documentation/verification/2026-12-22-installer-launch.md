# Proof: CI starts the Linux and Windows installers

- **Verdict:** proven.
- **Work:** `8003b7e`..`03201c3` on `iterate/installer-launch`, and the commit that adds this record
- **Agreement:** CHG-1042 in the [0.4.2 changelog](../changelog/0.4.2-Experimental.md); the backlog entry "Launch the Linux and Windows installers in CI" (CHG-0370) as of CHG-1041
- **Environment:** GitHub's `ubuntu-24.04`, `windows-2022` and macOS runners; a Linux cloud container with a virtual screen
- **Date:** 2026-12-22

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | The package job starts the app unpacked from the built Linux AppImage and passes only when it is ready | backlog | proven |
| C2 | The package job installs the Windows app silently, starts it and passes only when it is ready | backlog | proven |
| C3 | The check fails with a reason, and ends, when the packaged app stops on an error | diff | proven |
| C4 | On Windows the check ends the whole app and passes | run 50956827201 | proven |
| C5 | The macOS packages still start | existing behaviour | proven |

## Evidence

- **C1, C2, C5:** manual run [50959208223](https://github.com/Dyrits/OUTLORE/actions/runs/50959208223) on `03201c3`: the Linux, Windows and both macOS package jobs succeeded, and the Linux and Windows logs read `PASS: packaged sidebar, service bridge, terminal, and fuses are ready.` The run also built the Android APK; the publish and deploy jobs were skipped.
- **C3:** the AppImage built in the container, with its terminal module moved away, under the same check. Before the request had a time limit the check was still running after 150 seconds; with it, it ended with exit 1 and "did not render its screen and start its terminal within 30 seconds". With the module back it passed.
- **C4, shown able to fail:** run [50956827201](https://github.com/Dyrits/OUTLORE/actions/runs/50956827201) on `4a0bb9a`, before the fix: the Windows log read `PASS`, then `EBUSY: resource busy or locked, rm`, and the step failed. Run 50959208223 passed.
- **C1 and C2, shown able to fail:** the step failed on Windows in the first run; C3 shows the same script failing on a broken app.

The container runs as root and has no access to Electron's headers: the local package was built with the terminal module compiled against Node's headers and `npmRebuild=false`, and ran with `ELECTRON_DISABLE_SANDBOX=1`. GitHub's runs use the workflow as written.

**Reproduced:** by the author; no subagent was used.

## Regressions

| Check | Command | End state |
| --- | --- | --- |
| tests, typecheck, lint | the workflow's `check` job in run 50959208223 | pass |
| desktop tests | `node node_modules/vitest/vitest.mjs run apps/desktop` | pass: 25 files, 182 tests, 3 skipped |

## Not proven

- **The Linux AppImage's own launcher.** The job unpacks the AppImage and starts `squashfs-root/desktop`, so neither the AppImage runtime nor `AppRun` runs.

## Reproduce

```sh
gh workflow run package.yml --ref iterate/installer-launch
```

## New files

None.

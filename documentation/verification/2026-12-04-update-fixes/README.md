# Update fixes for 0.3.1-Experimental (CHG-0970, CHG-0971) · 2026-12-04

Run in the worktree on branch `iterate/update-fixes`, starting at `4d1bf6b4`. No real data folder was opened, nothing was tagged, published or pushed, and GitHub was not contacted.

## The new tests fail without each fix

Each fix's source files were put back to `4d1bf6b4` while the new tests stayed, then restored.

| Taken out | Failing tests |
| --- | ---: |
| Phone updater (return, replacement) | 6 of 26 |
| Desktop controller (return, replacement) | 8 of 22 |
| macOS updater | 4 of 13 |
| Windows and Linux updater | 1 of 3 |
| Host update from a paired device | 3 of 13 (two older tests now expect one look) |
| Release workflow checks | 1 of 11 |
| Phone failure notice (the rule changed back to show nothing) | 2 of 7 |

## The publish step against the broken release's shape

`python3 -I publish-step.py <repository>` runs the workflow's own **Publish GitHub Release** script in a scratch folder that holds only the four files the release job needs, with a stand-in `gh` that records what it is asked.

- A good release: checked, created as a draft, uploaded, checked, published.
- Files named `0.3.1-Experimental` whose update files name `0.3.1-Alpha`: refused before anything is created or uploaded.
- An already published release: refused with the reason before anything else.
- `0.3.0-Zeta` after `0.3.0-Experimental`: refused, number not raised.
- A draft holding a leftover `Alpha` file: uploaded, then refused before publication.

The checksum list that names other files, the other half of the broken shape, is refused in [releaseCheck.test.ts](../../../apps/desktop/test/releaseCheck.test.ts).
The installer names expected were read from `electron-builder`'s naming code (`linux-x86_64.AppImage` for the Linux x64 AppImage); they were not compared with a published release's file list.

## The phone's notice at phone width

A hidden Electron window, 390 points wide, showed the web export against a real service (throwaway data folder, echo harness) with a stand-in updater that names itself the phone's.
It is not a phone and not the Android app.

- [Failed update in the top bar](phone-width-failure-pill.png), [its dialog](phone-width-failure-dialog.png): **Open the release page** and **Try again** reached the updater, and the notice stayed closed after.
- [A waiting update whose look for a newer one failed](phone-width-waiting-update-question.png): the notice reads **Update ready (!)** and the question names the failure.
- A waiting update replaced while its question was open does not reopen a question about the new one.

## Found, not fixed: Windows and Linux follow only the same stage word

`node windows-linux-release-choice.cjs <electron-updater folder>` asks `electron-updater` 6.8.11's own GitHub provider, over a made-up release feed, what it picks.
An app on `0.2.15-Pre-Alpha` is offered `0.2.15-Pre-Alpha`, so nothing; one on `0.3.0-Experimental` is offered `0.3.1-Experimental`.
macOS and Android choose releases with Outlore's own rule and are offered both ways.

## Checks run

On the branch: Biome (`bun run check`), the typecheck of all workspaces, the full suite (555 test files passed and 7 skipped; 4,794 tests passed, 80 skipped by the sandbox or as opt-in; one needed a retry) and the web build.

## Not proved

A real Android phone (the return after half an hour, the replacement download, Android's install after one), a packaged macOS app updating from a published release, Windows and Linux at all, a real release run of the changed workflow, and a paired device updating a real host.

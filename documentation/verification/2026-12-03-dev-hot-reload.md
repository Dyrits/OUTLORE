# Live development server (CHG-0932) · 2026-12-03

macOS, Bun 1.4.3, Expo CLI 58.1.21, Electron 45.5.0, on branch `iterate/dev-hot-reload`.
The checks that watch files ran outside the thread's sandbox, where Metro fails with `EMFILE: too many open files, watch`.
The temporary check scripts are not committed.
Every source edit made by a check was reverted.

## Before the change

Expo started as the launcher did (`CI=1`) printed `Metro is running in CI mode, reloads are disabled`.
After an edit to `apps/app/src/shell/homeScreen.tsx`, no update was pushed on `/hot` in 15 seconds, and a fresh load of the bundle did not contain the edit.

## The real app, in a hidden window

`bun run dev` with a copy of the built main process that shows no window or Dock icon, the echo harness, and a throwaway data folder; the launcher itself was unchanged.
`CI=1` and `ELECTRON_RUN_AS_NODE=1` were set in the calling environment.

- The window rendered the sidebar and home screen through the real bridge and service.
- A saved edit of a home screen sentence showed in the window after 504 ms, and a value set on the page beforehand was still there, so the page was not reloaded; reverting showed the same way.
- After Ctrl-C (SIGINT to the process group) and a second run, the database was the same file and a value stored by the window was still there.
- An edit of `packages/service/src/main.ts` replaced Electron with a new one that rendered the app, and the revert did so again.

## The launcher, with a stand-in for Electron

- Environment copied from a terminal inside the installed app (its data folder, token, release and vendor folder), plus `CI`, `NODE_ENV=production`, `ELECTRON_RUN_AS_NODE` and a foreign `OUTLORE_APP_URL`: the launcher said it ignored the folder, named `Outlore Dev`, and Electron received none of them.
- Interface edits were pushed on `/hot` within about 200 ms with no Electron restart; an edit of `packages/controller` was pushed and also restarted Electron once.
- Edits and reverts in `packages/channel`, `packages/service`, `packages/relay` and `apps/desktop/src` each restarted Electron once.
- A second run while the first held the port, and runs while a stand-in server held 8081 on `::1`, `127.0.0.1`, `0.0.0.0` or `::`, exited with the port message without starting Expo or Electron.
- Closing the window (the stand-in exiting) ended the run with code 0 and freed the port; Ctrl-C stopped Electron and freed the port.
- The installed folder set by hand outside Outlore was refused before anything started.

## Not checked

A visible window, closed by hand; a real terminal inside the installed app; a change arriving while Electron is restarting; Windows and Linux; a Mac without Watchman.

# Recording the README media

The GIFs in `documentation/readme/` come from the real desktop app at version `0.2.13-Pre-Alpha` (recorded from commit `18b1c0bf`), and the screenshots from the redesigned interface of `0.4.3-Experimental` (CHG-1086), both on isolated data under `/tmp/outlore-demo`, driven by Playwright over the Chrome DevTools Protocol.
The agents' replies are scripted: `demo-harness.patch` lets the fake harness answer from `demo.base.json`, expose realistic model labels, and run thread tools (errand reports, mentions, Chronicler routing, and a failed turn for the backup companion), while pointing the built-in terminal at `OUTLORE_DEMO_SHELL`.
The patch is for recording only; never commit it.

To reproduce the recording from this revision:

1. Apply `documentation/readme/recording/demo-harness.patch` in a clean worktree and build the desktop app (`bun run --cwd apps/desktop build`).
2. Start the Expo web renderer on port 8123 (`bun run --cwd apps/app web -- --port 8123`).
3. Run `bash documentation/readme/recording/prepare.sh` from the repository root to populate `/tmp/outlore-demo` and initialize the demo `storefront` realm.
4. Run `OUTLORE_REPO="$PWD" bash /tmp/outlore-demo/scripts/all.sh` to launch the app on isolated data (`OUTLORE_HARNESS=fake`, `OUTLORE_DATA_DIR=/tmp/outlore-demo/data`) and record the six GIFs (`terminal`, `sidequest`, `handover`, `backup`, `mention`, `iskios`).
5. For the six screenshots (`quest-light`, `quest-dark`, `chronicle`, `companions`, `workshop-connectors`, `phone`), seed a fresh realm (`bash /tmp/outlore-demo/scripts/reset.sh`, with `OUTLORE_REPO` set), then run `python3 /tmp/outlore-demo/scripts/hero.py`. It plays its own conversations and does not need the GIFs.
   The GIF scenes still press controls by their `0.2.13` names.
6. Revert `demo-harness.patch` before committing.

The kit needs Bun, Python 3 with `playwright`, `ffmpeg`, and the workspace dependencies.
Its results go to `/tmp/outlore-demo/out/`.

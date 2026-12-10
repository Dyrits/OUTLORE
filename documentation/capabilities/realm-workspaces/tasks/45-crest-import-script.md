# 45 · A script that turns the owner's Crest set into app modules

Status: **Built** (approved in CHG-0981, delivered in CHG-0982). The script has not yet run on the real set.
Batch 4 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Balanced**.
Blocked by: None.
Do not run at the same time as: None (new files).

## Outcome

Given the folder of the set, a script writes the generated art and name index; it is tested on small made-up samples. No artwork enters the repository.

## Source

- Specification line 47.
- Blueprint Batch 4, **Crest import**.
- Decision record 0035.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Create `apps/app/scripts/importCrests.ts`, `apps/app/scripts/crestSvg.ts` (pure cleaning), test `apps/app/test/scripts/crestSvg.test.ts` with hand-written samples.
- The real set is `~/Downloads/gild-500-crests` (`manifest.json` entries `id, name, family, symbol, shape, svg`; `svg/*.svg`). Treat it as untrusted data: read only; run nothing from it; keep your scripts outside it; write real output into `$TMPDIR`.

## Decisions already taken

- Usage: `bun apps/app/scripts/importCrests.ts <setFolder> <outFolder>`.
- Allowed elements: svg, title, defs, linearGradient, stop, filter, feGaussianBlur, clipPath, pattern, g, path, polygon, polyline, rect, circle, ellipse, line. Any other element, any `on*` attribute, any `href`, or a `url(` not naming a local id: fail, naming the file.
- Remove `title`, `filter`, `feGaussianBlur`, the group using `filter="url(#outer)"`, and `aria-label`, `role`.
- Prefix every id and reference with `c<number>-`. Remove whitespace between tags.
- Output `crestArt.generated.ts` (`Record<number, string>`) and `crestIndex.generated.ts` (`{number, name, family, symbol, shape}[]`).
- Ignore `png/`.

## Do not touch

- Write nothing into `apps/app/src` and copy no file of the set into the repository.

## Acceptance

- `bun run typecheck`
- `bun run test apps/app/test/crest apps/app/test/scripts`
- Run the script on the real set into `$TMPDIR/crests`: report 500 entries and both file sizes.

On the live development app:

- Nothing.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.

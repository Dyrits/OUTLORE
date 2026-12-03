# Verification: Realm workspaces design documents (CHG-0863 to CHG-0868)

Date: 2026-12-01
Branch: `worktree/realms-redesign` (documentation only; no production code).

## What is verified

`check.py` verifies seven claims over the Realm workspaces design documents (`specifications.md`, `blueprint.md`, `draft.md`, `glossary.md`, `outline.md`, `requirements.md`, `architecture.md`, `ADR 0030`, `ADR 0031`, `changelog/0.3.0-Experimental.md`, `work-in-progress.md`, `backlog.md`):

1. **C1**: every relative Markdown link in the new and changed documents resolves to an existing path.
2. **C2**: `CHG-0863` to `CHG-0868` exist once each and collide with no entry across `documentation/changelog/`.
3. **C3**: ADR numbers are unique and `0030` and `0031` are listed in `documentation/architecture.md`.
4. **C4**: the glossary defines `Realm`, `Outpost`, `Crest`, `Arrangement`, and `Pin`, and `specifications.md` never calls an Arrangement a layout.
5. **C5**: every agent-checkable acceptance criterion in `specifications.md` (`1` to `12`) has a matching row in `blueprint.md`.
6. **C6**: every entry in `documentation/changelog/0.3.0-Experimental.md` has all required changelog fields (`Type`, `Event`, `Scope`, `Summary`, `Reason`, `References`, `Validation`, `Not run`).
7. **C7**: the code facts the blueprint rests on (`maxPanes = 3` and `minPaneWidth = 380` in `apps/app/src/shell/paneChain.ts`, latest migration `<= 0083`, one `useHostConnection` call in `apps/app/App.tsx`).

## Command and result

```sh
python3 documentation/verification/2026-12-01-realm-workspaces-docs/check.py .
```

Result on 2026-12-01: all checks (`C1` to `C7c`) passed (`ALL CHECKS PASSED`, exit 0).
Mutation checks earlier in the session confirmed `C1`, `C2`, `C4`, `C5`, and `C6` fail when their invariants are broken.

## Not verified

- No production code was written or built.
- Interactive controls in the HTML mockups (`documentation/art-direction/2026-12-01-realm-sidebar-options*.html`) were inspected visually in Chrome but not exercised interactively.

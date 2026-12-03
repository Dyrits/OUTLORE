# Handoff: Realm workspaces design (0.3.0-Alpha)

Date: 2026-12-01
Branch: `worktree/realms-redesign` (in `.worktrees/realms-redesign`, rebased onto `origin/main` at `c54e7cf3`, Release `0.2.15-Pre-Alpha`).
Scope: documentation and design only; no production code is written.

## What was settled and written

All owner agreements are recorded in `documentation/changelog/0.3.0-Experimental.md` (`CHG-0863` to `CHG-0868`), `documentation/capabilities/realm-workspaces/specifications.md`, `documentation/capabilities/realm-workspaces/blueprint.md`, `documentation/capabilities/realm-workspaces/draft.md`, `documentation/glossary.md`, `documentation/requirements.md`, `documentation/architecture.md`, and ADRs `0030` and `0031`:

- **Hierarchy & rename**: `Realm > Outpost > Quest > Errand`. Today's Realm becomes **Outpost** in one mechanical code rename first (`workspaces` keeps its table name, ADR `0030`). Each Realm lives on one host (no moving between hosts in v1), has its own Borderlands, and the migration creates one default Realm named **Iskios** holding all existing Outposts and Borderlands quests.
- **Realm lifecycle & scopes**: unique name per host; deletable with a counted warning (non-empty Realms archive with their content and restore whole; erasing is a second explicit step; the last Realm cannot be deleted). Lore gains a Realm scope, Connectors are enabled per Realm, default Companion & presets are per Realm, Rituals stay in Outposts, and Chronicle is per Realm.
- **Sidebar & Quick open**: search field opening **Quick open** (`⌘K` and `⌘T`), **Needs you**, **Running**, pinned **Arrangements** (Pins live on the host; Arrangements are remembered automatically per quest per device), one-line **Outposts** (pinned first, then recent, 4 max + `+N` searchable list, opening a flyout), and a floating **Crest** pill (**Icons** or **Dots**, device preference) beside Workshop. Errands never appear in the sidebar.
- **Splits**: up to 4 columns by 2 rows (8 panes) in any shape, 380 px minimum pane width, least-recently-used folding to notches; no conversation tabs inside panes.
- **Themes & contrast**: reactive tokens with instant recoloring and no reload (ADR `0031`); Look (`system`/`light`/`dark`) per Realm. Two clean modes: **Classic** (7 MIT-sourced/built-in themes with official Light & Dark pairs: One, Iskios, Black & white, Catppuccin Latte/Mocha, Rosé Pine Dawn/Main, Flexoki Light/Dark, Tokyo Night Day/Night; former Slate maps to One) and **Custom** (Crest Browser-level OKLCH customization with gamut halving, mud avoidance, optional 2–3 stop gradients, intensity, texture, contrast, live-preview Undo, constrained Shuffle, per-setting reset). Every Classic and Custom theme enforces WCAG 2.1 **4.5:1** for primary and secondary text and **3:1** for icons/borders across every surface stop, with untinted state colors.
- **Research & mockups**: `documentation/research/crest-theming-2026-12-01.md` (Crest Browser theming, contrast failure cases, and `CrestMobile` patterns), plus three HTML sidebar mockup rounds in `documentation/art-direction/2026-12-01-realm-sidebar-options*.html`.

## Verification

- `python3 documentation/verification/2026-12-01-realm-workspaces-docs/check.py .` passes all checks (`C1` to `C7c`) on the rebased branch (`documentation/verification/2026-12-01-realm-workspaces-docs/README.md`).
- Standards review (11 findings) applied; Specifications review checks (completeness, Acceptance-to-blueprint trace 1..12, code facts vs `origin/main` including migration `0083_companion_frames`, edge cases) verified.

## What remains

1. Push `worktree/realms-redesign` with `--force-with-lease` (needs owner approval because the rebase rewrote earlier pushed commits).
2. Keep the branch unmerged until ready to start `0.3.0-Alpha` (`0.2.15-Pre-Alpha` just shipped on `main`).
3. Before building, settle the 4 technical items in `blueprint.md`'s **Open** list (Outposts "recent" order, Needs-you errand source, Crest pill overflow, and whether the phone side menu adopts the Crest mobile horizontal-swipe / top-switcher layout).
4. Build in blueprint order, leaving typecheck and tests green at each step: (1) rename `realm` to `outpost`, (2) Realm record and migration, (3) reactive theme + 7 Classic themes + OKLCH Custom generator, (4) Crests, sidebar and Quick open, (5) Arrangements and 4×2 split panes.

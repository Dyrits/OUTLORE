# Verification: Reactive ThemeProvider, seven Classic themes, and OKLCH Custom theme generator (Realm workspaces Batch 3)

Date: 2026-12-02. Starting revision: `6cf811a6` (`worktree/realms-redesign-batch2`). Overall: C1 proven, C2 proven, C3 proven, C4 proven; live window/Android visual check deferred to human inspection.

## Claims

- **C1.** All seven Classic themes (**One**, **Iskios**, **Black & white**, **Catppuccin** Latte/Mocha, **Rosé Pine** Dawn/Main, **Flexoki** Light/Dark, **Tokyo Night** Day/Night) are available with official Light and Dark pairs, former `slate` and `islands` map to **One**, all four new MIT license notices are packaged in `apps/desktop/electron-builder.yml` and `apps/app/public/third-party-notices.txt`, and every Classic palette meets WCAG 2.1 contrast rules (>= 4.5:1 text and state ink, >= 7:1 primary text in `palettes.test.ts`). Source: `CHG-0868`, `documentation/capabilities/realm-workspaces/specifications.md`.
- **C2.** Pure OKLCH color math (`oklch.ts`) and `deriveTokens` (`deriveTokens.ts`) preserve hue via 18-step sRGB gamut halving, soften muddy warm hues (50–125°), keep state colors untinted, and clamp every surface and every 2-to-3 stop gradient stop (Linear, Radial, Angular) to at least WCAG 2.1 4.5:1 for primary/secondary text and 3:1 for icons and control borders (tightened under OS Reduced Transparency / Increased Contrast). Source: `CHG-0868`, `documentation/research/crest-theming-2026-12-01.md`.
- **C3.** Static `colors`, `outline`, `stateTones`, `styles`, `controlStyles`, `messageStyles`, and `treeStyles` exports are removed from `apps/app/src/foundation/` and replaced across all 197 component/style files by reactive `ThemeProvider`, `useTheme()`, `useStyles()`, and WeakMap-cached `makeThemedStyles()`, removing the window-reload theme-switch path (`reloadForColorScheme`). Source: `ADR 0031`, `documentation/capabilities/realm-workspaces/blueprint.md` (Step 3).
- **C4.** Formatting/linting (`biome check`), 7-workspace typecheck, and all `apps/app` and `apps/desktop` test suites pass. Source: `blueprint.md` ("each step leaving the typecheck and the tests green").

## Evidence

- **C1 (proven)**: `bun run test apps/app/test/foundation/palettes.test.ts apps/app/test/foundation/classicPalettes.test.ts apps/app/test/foundation/themeRules.test.ts apps/desktop/test/appIcon.test.ts apps/desktop/test/packaging.test.ts` passes (5 files, 115 passed, 6 skipped, 0 failed).
- **C2 (proven)**: `bun run test apps/app/test/foundation/oklch.test.ts apps/app/test/foundation/deriveTokens.test.ts` passes (2 files, 8 tests sweeping 4 bases × 2 looks × 8 hues × 3 intensities × 3-stop gradients, plus untinted state colors and accessibility floors).
- **C3 (proven)**: `bun run test apps/app/test/foundation/themeProvider.test.ts` passes, `theme.ts` and `styles.ts` no longer export static `colors`/`outline`/`stateTones`/`styles`, and `bun run --filter app typecheck` exits 0 across all 197 migrated files.
- **C4 (proven)**: `bunx biome check packages apps` passes across 1,613 files; 7-workspace `bun run typecheck` exits 0; `bun run test apps/app/test/ apps/desktop/test/` passes (162/162 files, 1,405 passed, 6 skipped, 0 failed).

## Reproduce

```bash
bun run check
bun run typecheck
bun run test \
  apps/app/test/conversation/choiceBubbleViews.test.ts \
  apps/app/test/foundation/palettes.test.ts \
  apps/app/test/foundation/oklch.test.ts \
  apps/app/test/foundation/deriveTokens.test.ts \
  apps/app/test/foundation/readableTokens.test.ts \
  apps/app/test/foundation/themeContext.test.ts \
  apps/app/test/foundation/themeRules.test.ts \
  apps/app/test/foundation/themeReadability.test.ts \
  apps/app/test/foundation/themeSettings.test.ts \
  apps/app/test/foundation/accentUse.test.ts \
  apps/app/test/settings/themeEditorRules.test.ts \
  apps/app/test/settings/customThemeRows.test.ts \
  apps/desktop/test/appIcon.test.ts \
  apps/desktop/test/packaging.test.ts
bun run test apps/app/test/ apps/desktop/test/
```

## Correction (CHG-0877)

C2's contrast claim did not hold at this revision: Classic palettes were returned untouched, Custom themes clamped surfaces against primary and secondary text only, and the gradient and texture were computed but drawn nowhere.
The acceptance is now checked by `apps/app/test/foundation/themeReadability.test.ts`, and the backdrop is drawn on web and the desktop only; see [CHG-0877](../changelog/0.3.0-Experimental.md).

## Update (CHG-0880)

C1's licence claim was refined after primary-source provenance verification ([`classic-theme-palettes-2026-12-02.md`](../research/classic-theme-palettes-2026-12-02.md)): Tokyo Night Day comes from `folke/tokyonight.nvim` under Apache-2.0, whose notice now ships as `apps/desktop/assets/tokyonight-nvim.LICENSE`, in `apps/desktop/electron-builder.yml`, and in `apps/app/public/third-party-notices.txt`, checked by `apps/desktop/test/packaging.test.ts`.
`themeProvider.test.ts` was renamed to `themeContext.test.ts`, `classicPalettes.test.ts` was merged into `palettes.test.ts`, `apps/app/test/settings/themeEditorRules.test.ts` was added, and `apps/app/src/foundation/colorScheme.ts` was deleted; see [CHG-0880](../changelog/0.3.0-Experimental.md).

## Update (CHG-0887)

CodeRabbit's later review of PR #17 found pairs the readability check did not cover (muted text on `accentSoft`, control outlines drawn in the accent, accent text, check marks on the accent) and a clamp that stopped short of white and black; `themeReadability.test.ts`, `oklch.test.ts` and `accentUse.test.ts` now cover them.
The gap beside Islands now paints the page's Custom backdrop under a translucent shadow veil (`themeSettings.test.ts`), and every Custom editor control names its exact value aloud while the editor previews the backdrop beside its controls (`customThemeRows.test.ts`).
The MIT notice of `rose-pine/palette` now ships beside the theme project's in both distributions.
The "Reproduce" command below was corrected to the current test files; see [CHG-0887](../changelog/0.3.0-Experimental.md).

## Update (CHG-0895)

CodeRabbit's fourth round on PR #17 found that a floor even white or black misses was still returned as if it passed, and that the Islands glow started opaque and hid the Custom backdrop at its center.
The clamps now return null for such a floor and `keepReadable` lists the pair it cannot verify (`oklch.test.ts`, `readableTokens.test.ts`); `deriveTokens` keeps the black or white endpoint as before and nothing on screen reports the pair.
The glow now starts at its tint's peak share as a translucent color (`themeSettings.test.ts`).
The repository's own `bun run check` passes at this change with no error and 6 warnings, all in the HTML reports under `documentation/architecture-audit/`.
The "Reproduce" commands now include it and `readableTokens.test.ts`; see [CHG-0895](../changelog/0.3.0-Experimental.md).

## Not verified here

- Visual appearance in a live desktop window and Android build (requires human review).
- Android theme persistence and phone backdrop (not delivered yet).

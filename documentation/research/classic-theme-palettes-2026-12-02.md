# Classic theme palettes: primary-source provenance

Researched 2026-12-02 through the GitHub API at the commits pinned below, for the four Classic themes CHG-0868 added beside One, Iskios and Black & white (finding STD3-D1 of the Batch 3 Standards review).
Each palette in `apps/app/src/foundation/*Palettes.ts` is adapted, not copied: hex values were moved where the Realm workspaces contrast acceptance (12) required it, so a value below that differs from Outlore's file is an adaptation, not a source error.

## Catppuccin

- Source: [`catppuccin/palette`](https://github.com/catppuccin/palette) at `07d02aa110ef9eb7e7427afca5c73ba9cf7f8ebd` (2026-03-21), `palette.json`.
- Licence: MIT, `LICENSE` reads "Copyright (c) 2021 Catppuccin", which `apps/desktop/assets/catppuccin.LICENSE` reproduces.
- Flavours used: Mocha for dark (`base` `#1e1e2e` as Outlore's `page`, `crust` `#11111b` as `ground`, `text` `#cdd6f4`) and Latte for light (`base` `#eff1f5` as `page`), each present in `palette.json`.

## Rosé Pine

- Sources: [`rose-pine/palette`](https://github.com/rose-pine/palette) at `92af52b465ab6e47437aca223c9b8d3009a2023b` (2025-11-05) for the colour values, and [`rose-pine/rose-pine-theme`](https://github.com/rose-pine/rose-pine-theme) at `781bb844aae0bcec2763b23a4c7d3cc6aede780c` (2026-07-05) for the project's licence.
- Licence: MIT in both; `rose-pine/rose-pine-theme/LICENSE` reads "Copyright (c) 2023 Rosé Pine" and `rose-pine/palette/LICENSE` reads "Copyright (c) mvllow".
- Outcome (2026-12-02): both notices ship. `apps/desktop/assets/rose-pine.LICENSE` reads "Copyright (c) 2022 Rosé Pine" (the theme project, with an earlier year), and `apps/desktop/assets/rose-pine-palette.LICENSE` reproduces `rose-pine/palette/LICENSE` at the pinned commit ("Copyright (c) mvllow"), the source of the colour values; both are listed in `apps/desktop/electron-builder.yml`, included in `apps/app/public/third-party-notices.txt`, and checked by `apps/desktop/test/packaging.test.ts`.
- Updating the palette keeps both notices current in both distributions.
- Variants used: Main for dark (`base` `#191724` as `page`) and Dawn for light (`base` `#faf4ed` as `page`).

## Flexoki

- Source: [`kepano/flexoki`](https://github.com/kepano/flexoki) at `8d723bac4a9ac46adfdf99d42155286977aac72a` (2026-03-07), the colour table in `README.md`.
- Licence: MIT, `LICENSE` reads "Copyright (c) 2023 Steph Ango", which `apps/desktop/assets/flexoki.LICENSE` reproduces.
- Values used: `paper` `#FFFCF0` as the light `page`, `base-950` `#1C1B1A` as the dark `page`, `black` `#100F0F` as the dark `ground` and the light `text`.

## Tokyo Night

- Dark source: [`enkia/tokyo-night-vscode-theme`](https://github.com/enkia/tokyo-night-vscode-theme) at `7c0f11eaef322f293621ca7befe462214b7ea468` (2025-02-05), `themes/tokyo-night-color-theme.json` (`editor.background` `#1a1b26`, Outlore's dark `page`); MIT, `LICENSE.txt`, reproduced as `apps/desktop/assets/tokyo-night.LICENSE` ("Copyright (c) 2020 Enkia").
- Light source: Enkia's light theme is "Tokyo Night Light" (`themes/tokyo-night-light-color-theme.json`: `editor.background` `#e6e7ed`, `sideBar.background` `#d6d8df`, `editor.foreground` `#343b59`), and none of Outlore's light values come from it.
- Outlore's light look is Tokyo Night **Day** from [`folke/tokyonight.nvim`](https://github.com/folke/tokyonight.nvim) at `d8e9ca64c0b8e574051f14bf1486ecd12b81de89` (2026-11-29): `extras/kitty/tokyonight_day.conf` gives `background` `#e1e2e7` (Outlore's light `page`), `#c4c8da` (Outlore's light `border`) and `#d0d5e3` (Outlore's light `ground`), and `lua/tokyonight/colors/day.lua` derives Day by inverting the Night palette.
- tokyonight.nvim's repository licence is Apache-2.0 (`LICENSE`), although its generated `extras` files carry a "license: MIT" header; Outlore follows the repository's `LICENSE`.
- Outcome (2026-12-02): the Apache-2.0 notice ships as `apps/desktop/assets/tokyonight-nvim.LICENSE`, listed in `apps/desktop/electron-builder.yml`, appended to `apps/app/public/third-party-notices.txt`, and checked by `apps/desktop/test/packaging.test.ts`; the light colours stay as they are.

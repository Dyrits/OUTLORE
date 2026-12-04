---
status: accepted
---

# The theme is reactive, so a Realm switch recolors the app at once

Agreed 2026-12-01 (CHG-0864), to be built in 0.3.0-Alpha. Today the colors are a module-level constant chosen from `localStorage` when the app loads (`foundation/colorScheme.ts`, `palettes[theme][colorScheme]` in `theme.ts`), 144 files read them and 110 `StyleSheet.create` calls are bound to them, so choosing a theme reloads the page, and only the web build can choose. A theme per Realm needs a switch of colors in place, so the constant is replaced by reactive theme tokens read through one hook or style factory, on web, desktop and Android alike. Whether the web build uses CSS custom properties and Android a context is a decision for the blueprint; the obligation is that a Realm switch recolors every screen with no reload and no lost in-memory state.

The tokens come from a Realm's theme on the host (a base palette, a hue, an intensity, a Look and a contrast): the four themes One, Iskios, Black & white and Slate remain as base palettes, the tint is computed in JavaScript, and the state colors never take the tint. Layout settings (Islands or Flat, gap, radius, lift) stay device settings. The reload-and-resume path of the theme chooser is removed.

Considered: a reload on every Realm switch, as the theme chooser does now (rejected: it flashes, drops open panes' memory, and makes the switch feel slow); instant recoloring on web with a reload on Android (rejected: the apps would differ, against the requirement of the same features in every app). Hard to reverse because it rewrites how every screen reads its colors.

Proposed amendment for 0.3.1-Experimental: [0035](0035-crest-artwork-ships-with-the-app-and-a-realm-stores-its-number.md) replaces the computed tint and Custom themes with a gallery; the reactive tokens stay.

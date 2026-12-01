# Crest Browser theming, contrast and mobile shell: primary-source notes

Researched 2026-12-01 from a shallow clone of [`crest-browser/Crest`](https://github.com/crest-browser/Crest) at commit `aa74c853ade60fe6a792efea83ce407d0b944cba` (committed 2026-12-01, "Keep the selected Mac update channel (#1505)") and public GitHub issue tracking.
This is a bounded reading focused on Space theming, device appearance settings, color and contrast math, and the iOS/iPadOS shell (`CrestCore`, `CrestShared`, `CrestMobile`).
Nothing was built or run; contrast ratios for built-in palettes were computed directly from the sRGB values in source using both Crest's APCA formula and WCAG 2.1 relative luminance.
Paths below are relative to commit `aa74c853ade60fe6a792efea83ce407d0b944cba`.

## License

Mozilla Public License 2.0 (`LICENSE`, `NOTICE`).
Heraldic crest figures carry their own CC BY 3.0 credits (`THIRD_PARTY_NOTICES.md`).
Ideas only; do not copy Crest's source files into Outlore.

## 1. Per-Space theme controls, Appearance settings and storage

### Per-Space theme controls (`SpaceBranding` and the Forge)

Crest edits a Space's look in `BrowserCrestForge` (`CrestShared/Features/Spaces/Components/Forge/BrowserCrestForge.swift`), which opens with a live stage preview (with Shuffle and Undo up to 40 steps), one-tap Templates, a Colors section with two color wells (`Background` and `Accent`, plus `Pattern` when a sidebar pattern is active; `SpaceBranding.Wells.cs`), 13 built-in palettes (`BrowserSpacePalette.swift`), and an Icon picker (heraldic crest or simple symbol/emoji).
A **More Customization** sub-page exposes sidebar patterns (`Solid`, `Diagonal`, `Chevron`, etc.) and five per-Space sliders and pickers (`BrowserCrestForge.swift`, `SpaceBranding.cs`, `SpaceBranding.Normalization.cs`):

- **Colors and gradients**: up to 3 palette colors (`MaximumColorCount = 3`), each optionally running into a 2-to-3 stop gradient (`MaximumGradientColorCount = 2` additional stops) with `GradientKind` (`Linear` default, `Radial`, `Angular`) and `GradientAngle` in `[0, 360)` degrees; crests can also detach into a 6-slot per-layer palette (`MaximumCrestPaletteCount = 6`, `BrowserCrestForgeColors.swift`).
- **Intensity (`BannerStrength`)**: `[0, 1]`, default `1` (`SpaceBranding.cs`, `StoredSessionCodec.Branding.cs`), controlling the opacity of the colored sidebar field over the system window background.
- **Readability fade (`ReadabilityFade`)**: `[0, 1]`, default `0.34` on `SpaceBranding.Neutral` and `0.25` for legacy records (`SpaceBranding.cs`), darkening or lightening the sidebar behind text.
- **Folder colors (`FolderColorIntensity`)**: `[0, 1]`, default `0`, controlling how strongly folder colors tint folder rows.
- **Texture (`TextureStrength`)**: `[0, 1]`, default `0` (up to `0.5` on textured palettes like `Linen` in `BrowserSpacePalette.swift`), layering film grain over the sidebar.
- **Text color (`TextColorMode`)**: `Automatic` (default), `Light`, `Dark`, or `System` (`SpaceTextColorMode.cs`).

Light and dark appearance is **not** per-Space: `AppearanceMode` (`System` default, `Light`, `Dark`) lives on `DeviceAppearance` and applies to every Space and window on the device (`AppearanceMode.cs`, `DeviceAppearance.cs`).
In dark windows, a device-wide `DarkSpaceDimming` slider (`[0, 1]`, default `0`) dims every Space's colors toward a hue-tinted charcoal (`AppearanceNumber.cs`, `SpaceBranding.Paint.cs`).

### Device Appearance settings (`DeviceAppearance`)

The Look and Feel page (`BrowserLookAndFeelSettingsPane.swift`) edits the live sidebar beside it (or shows a pinned preview in sheets) and offers per-setting reset buttons (`CrestSettingRow`).
Its core rules and defaults are enforced in `CrestCore/src/CrestCore/Contracts/Appearance/DeviceAppearance.cs`, `AppearanceNumber.cs`, and `AppearanceSwitch.cs`:

- **Address bar placement (`AddressBarPlacement`)**: `Sidebar` (default) or `Top` (one bar per page card in a split; `AddressBarPlacement.cs`).
- **Space switcher icons (`SpaceIconDisplay`, `SpaceIconSizing`, `SpaceIconScale`)**: `Icons` (default when null) or `Dots` (`SpaceIconDisplay.cs`); automatic fit or manual scale in `[0.3, 1.5]` step `0.05`, default `1`.
- **Space page animation (`AnimatesSpacePages`)**: on (`true`) slides pages when switching Spaces; off fades them (`AppearanceSwitch.cs`).
- **Hidden sidebar hover and motion**: reveal strip width `SidebarRevealWidth` in `[1, 24]` pt step `1`, default `14` pt; hover delay `SidebarRevealDelay` in `[0, 1000]` ms step `10`, default `200` ms; slide duration `SidebarSlideLength` in `[0, 480]` ms step `10`, default `160` ms; plus switches `RevealsSidebarInFullScreen` (default `false`) and `RevealsSidebarOnSpaceShortcut` (default `false`).
- **Other surface controls**: `CornerRadius` `[0, 40]` pt (default `10`), `WindowBorderWidth` `[0, 10]` pt (default `8`), `TabSize` `[0.6, 1.4]` step `0.1` (default `1`), `SelectedTabOpacity` `[0.5, 1]` (default `0.8`, noted in comments as keeping ink text above 4.5:1 over the darkest sidebar), and `PinFill` / `PinGlow` / `HoverFill` / `AddressFill` / `AddressBorder` all `[0, 1]` (default `0`).

### Storage split

Per-Space `SpaceBranding` is normalized by `SpaceBranding.Normalization.cs`, serialized as JSON by `StoredSessionCodec.Branding.cs`, and synced across devices inside `SpacePayload.Branding.cs` with a `RenderingVersion` field so older clients can degrade gracefully.
`DeviceAppearance` is clamped on arrival by `DeviceAppearance.Bounded()` (`AppearanceNumber.Bounded`), persisted locally as JSON inside SQLite via `DeviceAppearanceDocument.cs` and `SqliteConnection.cs`, and never synced (`DeviceAppearance.cs`).

## 2. Color derivation and contrast handling

- **Perceptual color space (OKLCH / OKLab)**: `PerceptualColor.cs` implements Björn Ottosson's sRGB-to-OKLab/OKLCH conversions and maps out-of-gamut colors back into sRGB by preserving lightness and hue while binary-searching chroma in 18 steps (`HeldChroma`).
- **Mud avoidance and gradient blending**: `PerceptualColor.cs` stores an sRGB cusp lightness table (`CuspLightnesses`, every 10 degrees) and flags warm hues (`50` to `125` degrees, orange through olive) as muddy when `chroma >= 0.03` and `lightness < cusp - 0.20`; `BlendingStops` inserts intermediate OKLCH stops every 30 degrees when vivid neighbors are more than 60 degrees apart, taking the long way round the wheel if the short path crosses mud.
- **Auto-generated gradient partners (`ColorHarmony.cs`)**: when adding a second or third gradient color, Crest turns 45 degrees in OKLCH, steps lightness by `0.12` / `0.08` (pulling 25% toward the hue's cusp), and nudges lightness in up to 80 steps of `0.005` until WCAG 2.1 contrast against white or black reaches `textFloor = min(4.5, seedContrast)`.
- **Dark-mode dimming (`BrandColor.cs`, `SpaceBranding.Paint.cs`)**: `Dimmed(amount)` pulls channels toward a tinted charcoal ceiling (`0.08` to `0.12` brightness at `0.8` saturation), scales `ReadabilityFade` by `(1 - dimming)`, and forces `TextColorMode = Automatic` so a light-mode dark-text override cannot produce dark-on-dark text.
- **Foreground tone selection (`ColorPalette.cs`)**: `TextTone(strength, readabilityFade, window)` composites each painted stop at `BannerStrength` over a fixed gray window estimate (`0.12` dark, `0.93` light), then applies the readability overlay (`min(readabilityFade * 0.55, 0.7)` toward black for light text or white for dark text), and compares the **weakest APCA `LightnessContrast`** across stops for pure white (`1`) vs pure black (`0`), picking whichever is higher (white on tie).
- **Accessibility boosts (`BrowserSpaceBannerBackground.swift`)**: on Apple platforms, `accessibilityReduceTransparency` raises `BannerStrength` to at least `0.85` and `ReadabilityFade` to at least `0.42`, and `colorSchemeContrast == .increased` adds `+0.10` to the readability overlay (capped at `0.70`).

## 3. Concrete contrast failure cases

1. **Built-in palettes failing WCAG 4.5:1 under Crest's own APCA rule**: computing WCAG 2.1 contrast on the exact sRGB stops in `BrowserSpacePalette.swift` and `Tincture.cs` shows three built-in palettes fail 4.5:1 for primary white text when `ReadabilityFade = 0`, and two still fail at the neutral `0.34` fade (`18.7%` black overlay):
   - **`Ocean`** (`(0.207, 0.609, 0.852)` to `(0.211, 0.729, 0.729)`): APCA picks light text (`Lc 51.2` vs `47.0`), yielding **2.37:1** WCAG at the bright cyan stop (`3.51:1` even at `ReadabilityFade = 0.34`), whereas black text would be `9.28:1`.
   - **`Crest` (flagship)** (`CrestInk` to `CrestDusk` to `CrestSky (0.353, 0.608, 0.784)`): APCA picks light text (`Lc 62.1` vs `0.0`), yielding **3.02:1** WCAG at `CrestSky` (`4.38:1` even at `ReadabilityFade = 0.34`).
   - **`Orchid`** (`(0.648, 0.390, 0.821)` to `(0.873, 0.415, 0.651)`): APCA picks light text (`Lc 63.1` vs `37.6`), yielding **3.12:1** WCAG at the pink stop (`4.52:1` only if `ReadabilityFade >= 0.34`).
2. **Secondary and dimmed text**: Crest picks a single binary tone (`white` or `black`) and relies on translucent `.secondary` foregrounds and `DimsUnloadedTabs` (`AppearanceSwitch.cs`); at 65% opacity over `Ocean` and `Orchid`, secondary text falls to **1.76:1** and **2.14:1** WCAG.
3. **Unchecked manual overrides**: users can drag `ReadabilityFade` to `0` (`BrowserCrestForge.swift`) or force `TextColorMode` to `Light`, `Dark`, or `System` (`SpaceTextColorMode.cs`) with no floor or warning, allowing dark text on `Midnight` (~1.67:1) or white text on `Linen` (~1.28:1).
4. **Gradient stop blind spots**: `SpaceGradientKind.cs` derives `DrawnFill.TextTone` from `fill.Colors[0].TextTone` alone, ignoring lighter or darker tail stops; `ColorPalette.TextTone` only checks listed stops, not intermediate blended hues; and `SpaceBranding.Paint.cs` (`Appearing(dimming)`) dims `Colors.Colors` in dark mode but explicitly skips `ColorGradients`, leaving gradient tails bright under light text.
5. **Seed-limited harmony floor**: `ColorHarmony.cs` sets `textFloor = min(4.5, seedContrast)`, so any user-chosen seed color below 4.5:1 propagates its low contrast to generated partners, and manual color edits bypass `ColorHarmony` altogether.
6. **Tinted folder icons on tinted sidebars**: GitHub issue `#1329` ("bug: folder icons colors matching color tint lead to poor contrast") documents folder icons and titles (`FoldersTintTitle`, `FolderColorIntensity`) blending into similarly hued Space backgrounds.

## 4. Ideas for Outlore and conflicts with the specification

### Ideas to adopt

- **OKLCH math with gamut halving and mud avoidance**: using OKLCH (`PerceptualColor.cs` approach) to derive surface tints from a Realm's hue and intensity keeps perceived lightness uniform across hues, avoids muddy dark yellows/oranges, and preserves hue when clamping chroma to sRGB.
- **Guaranteed WCAG 2.1 clamping in OKLCH**: instead of Crest's post-hoc binary white/black APCA picker, clamp every derived surface's OKLCH lightness (and/or chroma) against the chosen Look's text tokens until every text/surface pair reaches at least 4.5:1 and every icon or control border reaches at least 3:1, including secondary/muted text tokens (expressed as opaque or contrast-checked colors rather than raw alpha).
- **Live-preview editor ergonomics**: pair instant recoloring with Undo history, Shuffle (constrained to passing palettes), one-tap curated presets, and per-setting reset controls (`BrowserCrestForge.swift`, `BrowserLookAndFeelSettingsPane.swift`).
- **Accessibility floor hooks**: automatically tighten surface opacity and contrast floors when the OS reports Reduce Transparency or Increased Contrast (`BrowserSpaceBannerBackground.swift`).
- **Clean synced-vs-local split**: keep Realm theme tokens synced on the host and device preferences (`Icons`/`Dots`, layout, motion) device-local, mirroring Crest's `SpaceBranding` vs `DeviceAppearance` boundary.

### Conflicts with Outlore's specification

- **Look scope**: Crest keeps light/dark appearance device-global (`AppearanceMode` on `DeviceAppearance`), whereas Outlore specifies Look (`light`, `dark`, `system`) **per Realm** (`documentation/capabilities/realm-workspaces/specifications.md`).
- **Contrast guarantee vs arbitrary pickers**: Crest allows freeform multi-stop RGB gradients, `ReadabilityFade = 0`, and manual `Light`/`Dark` text overrides that routinely break WCAG 4.5:1; Outlore requires a parametric theme (base palette + hue + intensity + contrast + Look) computed so the editor **cannot** produce a theme below 4.5:1 for text or 3:1 for icons and control borders.
- **Metric**: Crest selects text tone with APCA (`ColorPalette.cs`), which disagrees with WCAG 2.1 on saturated mid-tones like `Ocean` and `CrestSky`; Outlore's acceptance criteria mandate WCAG 2.1 ratios (`4.5:1` and `3:1`).
- **Untinted state colors**: Crest tints tabs, pins, and folders with Space or folder colors (`TintsSelectedPins`, `FoldersTintTitle`), whereas Outlore forbids tinting state colors (running, waiting, failed).
- **Crest complexity**: Crest's 6-layer heraldic Forge with independent crest palettes is heavier than Outlore's reduced Crest (shield colored from Realm hue + emblem + shuffle).

## 5. Phone (`CrestMobile`)

Crest's iOS/iPadOS shell (`CrestMobile/`) shares the Space switcher and sidebar sections with Mac while adapting navigation and chrome to touch:

- **Top segmented Space switcher**: `MobileBrowserSidebarChrome.swift` stacks the address bar above `BrowserSpaceSwitcher`, which chooses the `.scrollingSegments` arrangement on touch (`BrowserSpaceSwitcher.swift`, `BrowserSpaceSwitcherScrollingSegments.swift`).
  It renders each Space's crest (or dot when `SpaceIcons == .dots`) in a capsule strip that scales automatically to fit width before adding overflow controls, and accepts drag-and-drop onto a Space segment (`MobileBrowserReorderDropFeed`).
- **Full-screen Space tinting and swipe-between-Spaces**: `MobileBrowserSidebarPager.swift` wraps `BrowserSidebarSpacePager` over a full-bleed `SpaceBackdropBlend` (`ignoresSafeArea()`) that renders `BrowserSpaceBannerBackground` for the active Space and cross-fades backdrops continuously as the user swipes horizontally.
  `PlatformSpacePager.swift` uses a native horizontal paging `ScrollView` (`.scrollTargetBehavior(.paging)`), updates `SpaceForegroundBlend.swift` on every scroll frame so top/bottom chrome smoothly interpolates foreground tone and accent color between Spaces, and temporarily reorders `jumpOrder` when tapping a non-adjacent Space so it slides in like a neighbour in 240 ms (respecting `accessibilityReduceMotion`).
- **Page vertical structure (`MobileBrowserSpacePage.swift`)**: from top to bottom inside each paged Space sit (1) the pinned favorites grid (`PinnedTabGridLayout.swift`, up to 4 columns with balanced row distribution, held stationary via `.visualEffect` during a swipe when adjacent Spaces share pins), (2) `BrowserSpaceHeader` (Space name and `⋯` actions menu for New Tab, Create Folder, Tidy, History, Settings), and (3) `BrowserSidebarTabList` (collapsible folders with tab counts, New Tab row, and current tabs).
- **Floating glass action pill (`MobileBrowserSidebarBottomChrome.swift`, `MobileSpaceActions.swift`, `MobileSpaceActionButtons.swift`)**: bottom chrome floats in `.glassEffect(.regular, in: .capsule)` pills (60 pt height) holding New Tab on the leading side and Space actions (Private Browsing, Archive with count, Downloads with badge, Settings) on the trailing side, collapsing into one capsule via `ViewThatFits` on narrow widths while letting tab rows scroll beneath it.

### Ideas for Outlore's phone side menu

- **Continuous horizontal swipe between Realms**: paging the side menu's Realm content horizontally with a smooth background/foreground color cross-fade (`PlatformSpacePager` + `SpaceForegroundBlend` pattern) lets phone users flick between Realms without hunting for small targets, while keeping the Crest row in sync.
- **Jump-as-neighbour animation**: reordering a distant Realm next to the current one during a tap-triggered switch avoids flashing through unrelated Realms' colors mid-transition.
- **Balanced-width compact bottom pill**: keeping the Realm Crests (Icons or Dots) and Workshop button in a floating bottom capsule that collapses cleanly with `ViewThatFits` fits Outlore's agreed phone side menu (`specifications.md`, "Phone"), where Crests live in the bottom row rather than at the top.
- **What to skip from `CrestMobile`**: skip the 4-column pinned favorites tile grid (Outlore's rule is small single-row Pins, never large tiles) and skip unguarded full-screen Space gradients unless clamped to Outlore's 4.5:1 / 3:1 contrast rules.

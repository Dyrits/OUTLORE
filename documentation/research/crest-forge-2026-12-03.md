# Crest Browser's Space Forge and crest editor: primary-source notes

Researched 2026-12-03 from a clone of [`crest-browser/Crest`](https://github.com/crest-browser/Crest) at commit `aa74c853ade60fe6a792efea83ce407d0b944cba` (2026-12-01), the commit of the [earlier theming note](crest-theming-2026-12-01.md).
The upstream head on 2026-12-03 was `0201ad95f`, 36 commits later; a diff of the editor, color well, branding contract and artwork credit paths between the two showed no change.
Nothing was built or run, so every behavior here is read from source and no screen was seen.
The scope is the Apple (SwiftUI) editor on Mac, iPhone and iPad; the `CrestDesktop` (Svelte) copy of it was not read.
Crest paths are relative to commit `aa74c853`; `…/Forge/` is `CrestShared/Features/Spaces/Components/Forge/`, `…/Terms/` is `CrestCore/src/CrestCore/Contracts/Session/Branding/Terms/`, `…/ColorWell/` is `CrestShared/DesignSystem/Components/CrestColorWell/` and `…/CrestArt/` is `CrestShared/Features/Spaces/Components/BrowserSpaceBranding/Components/Crest/`, `…/Studio/` and `…/Emblems/` are `CrestShared/Features/Spaces/Components/BrowserSpaceBrandingEditor/Studio/` and its `Emblems/`, and `…/Branding/` is `CrestCore/src/CrestCore/Contracts/Session/Branding/`.
A bare file name is the one file of that name in the clone.
Outlore claims were read at commit `469105e4`.
On 2026-12-04, before this note was first pushed, the owner had the material copied from Crest removed (shape and region paths, drawing measures, the template and palette tables, color values); read it in the cited files.

## 1. Licences

| What | Licence | Source |
| --- | --- | --- |
| Crest's code | Mozilla Public License 2.0, "Copyright 2026 Paul Davis" | `LICENSE`, `NOTICE` |
| Crest's name, icon, logos, "visual identity" and confusingly similar designs | Reserved marks, not licensed by the MPL | `TRADEMARKS.md`, `NOTICE` |
| 32 heraldic figures | CC BY 3.0, from game-icons.net | `CrestShared/Resources/HeraldicArtworkCredits.txt` |
| 6 simple figures (Bright Star, Moon, Chevrons, Lens, Spark, Sprout) | No separate credit: they have artwork in `CrestHeraldry.xcassets` and no line in the credits file | `…/Terms/CrestSymbol.cs:74-83` |
| Emoji catalog | Generated from Unicode Emoji 17.0 test data, Unicode notice | `THIRD_PARTY_NOTICES.md` |
| Other figures, the laurel border, the symbol source | Apple SF Symbols referenced by name; Crest ships no files for them | `…/Terms/CrestSymbol.cs:42-73`, `…/CrestArt/BrowserSpaceCrestTrimView.swift` |

The CC BY 3.0 claim of the earlier note holds.
It also matches the upstream collection: [`game-icons/icons` `license.txt`](https://github.com/game-icons/icons/blob/master/license.txt) (head `82d9488` when read) says the icons are CC BY 3.0 "or CC0 if mentioned below", marks neither Lorc, Delapouite nor Caro Asercion as CC0, and asks for the mention "Icons made by {author}".

**Authors** (32 figures, `HeraldicArtworkCredits.txt`):

- **Lorc** (22): Dragon (`dragon-spiral`), Direwolf, Lion, Stag (`stag-head`), Raven, Eagle (`eagle-emblem`), Fox (`fox-head`), Wyvern, Hydra, Kraken (`octopus`), Scorpion, Bat (`batwing-emblem`), Rose, Pine (`pine-tree`), Crossed Swords, Crossed Axes, Sword (`broadsword`), Trident, Anchor, Castle, Scales, Dragon Head.
- **Delapouite** (8): Griffin (`griffin-symbol`), Bear (`bear-head`), Horse (`horse-head`), Unicorn, Serpent (`snake-spiral`), Seahorse, Falcon (`falcon-moon`), Fleur-de-lis (`fleur-de-lys`).
- **Caro Asercion** (2): Boar, Willow (`willow-tree`).

**What attribution requires.**
[CC BY 3.0 section 4(b)](https://creativecommons.org/licenses/by/3.0/legalcode.txt) asks, reasonably for the medium, for the author's name, the work's title, the URI the licensor associates with it, and for an adaptation a credit saying how it was used; section 4(a) asks that the licence (or its URI) travel with the work.
Crest meets it with a text file listing each title, author and icon URL, the licence URL and "Changes: removed the background; artwork is rendered as a scalable, recolorable template", shown in an Artwork Credits sheet (`CrestMac/Features/Settings/Components/BrowserSettingsSpacePage.swift:178-203`).
Outlore did the same before CHG-0452 (a credits file shipped with the app and a test keeping the copy equal) and would need it again.

**MPL 2.0 and trademarks.**
MPL is file-level copyleft: a Crest source file copied or translated into Outlore (Apache 2.0) would stay under MPL 2.0 with its notice.
Reimplementing behavior from a description avoids copying files, and this note carries none of Crest's value tables or path strings.
`TRADEMARKS.md` reserves "Crest" and its visual identity, so the `Crest` template and palette, which are "the colors of Crest's mark" (`…/Terms/SpaceHouse.cs:36-40`), should not be reproduced under that name.
Whether the six uncredited simple figures belong to that reserved identity is not stated; they arrived with "Bring the modern brand to the app and to setup (#1251)" (`fd219122f`).

## 2. The Space Forge, top to bottom

One view, `BrowserCrestForge` (`…/Forge/BrowserCrestForge.swift`), in a grouped settings form, 720 pt wide on the Mac (`…/Forge/BrowserCrestForgeStage.swift:242`).
There is no Save or Cancel: every control writes the Space's look at once.

### 2.1 Main page ("Appearance")

| Order | Block | Contents | Source |
| --- | --- | --- | --- |
| 1 | **Stage** | Large live crest on the Space's own sidebar field; Shuffle and Undo top right; on iPhone and iPad also the editable Space name under the crest | `BrowserCrestForge.swift:94-105,178-189` |
| 2 | **Templates** | Two captioned grids, Simple (6) and Heraldic (9); footer "A template sets the icon and colors together." | `:96-105` |
| 3 | **Colors** | Rows **Background** and **Accent** (and **Pattern** while a sidebar pattern is on), each a round color well; then **Presets**, the 13 palettes | `:106-111`, `BrowserSpaceColorWells.swift` |
| 4 | **Icon** | Segmented control Crest / Symbol / Emoji and its content | `:112-116` |
| 5 | **More Customization ›** | A row that swaps the page for the sub-page, animated unless motion is reduced | `:117-132` |

### 2.2 The stage

- Mac: at least 284 pt high, crest 188 pt. Narrow phone: crest 148 pt, stacked (`BrowserCrestForgeStage.swift:57-90,226-243`).
- Background is the live sidebar field (colors, pattern, strength, readability fade, texture) under a black shade from 5% to 28% at 62% to 34%; the stage is forced to dark color scheme and rounded as a card (`:25-30,116-127`).
- **Shuffle** and **Undo** are small glass buttons; Undo is disabled with an empty history (`:129-140`).
- On the main page the crest stands alone and centered. On More Customization it moves left and a row of part colors appears beside it (below it on a narrow phone) (`:53-75`).

### 2.3 Undo

- A history of up to **40** previous looks (`BrowserCrestForge.swift:370-381,427-429`). It holds the branding only, not the Space's name or symbol/emoji. It lives with the view, with no redo.
- Every change to the look is remembered; an intensity-style slider drag counts as one step (`:67-88`).
- Read from source, not observed: the color popover does not signal drag start and end, and hands changes over every 33 to 120 ms (`…/ColorWell/CrestColorPopover.swift:293-312`), so a long drag on the wheel appears to add many steps and can push older ones out.

### 2.4 Shuffle

`BrowserCrestForge.shuffled` (`BrowserCrestForge.swift:389-424`) composes:

| Part | Choice |
| --- | --- |
| Icon | Always becomes a crest |
| Shape | Any of the 8 offered |
| Field | 50% Plain, else one of the other 6 offered |
| Band | 50% None, else one of the other 7 offered |
| Emblem | Any of the 69 offered figures |
| Count | 75% one, else two or three |
| Border | Any of the 7 offered (None included) |
| Finish | Flat, Shadow, Sheen or Embossed |
| Part colors | Reset to follow the Space |
| Sidebar pattern | Solid |
| Background | A dark named color (`…/Terms/Tincture.cs`), sometimes run into a harmony partner as a gradient |
| Accent | A light named color, sometimes as a gradient |

Intensity, readability fade, folder colors, texture, text mode and the unoffered fine measures are kept.
No contrast check runs on the result beyond the dark/light split.
`BrowserCrestStudioAppearance.shuffle` (`…/Studio/Support/BrowserCrestStudioAppearance.swift:5-28`) is an older, narrower shuffle with no caller at this commit.

### 2.5 Templates

A tile is the house's crest (40 pt) on a short sidebar painted in the house's own background and texture, with its name; the tile worn unchanged is marked selected (`BrowserSpaceTemplatePicker.swift:41-101`).
Pressing one sets colors, gradients, texture, pattern (Solid), crest and icon style, and **keeps** the Space's intensity, readability fade, folder colors and text mode (`…/Terms/SpaceHouse.cs:194-223`).
If it replaced colors the person had made (not another house's), a notice "Applied {name}" offers **Undo** (`BrowserSpaceTemplatePicker.swift:55-73`).

Every house starts from the same sidebar settings (`SpaceHouse.cs:251-262`) and assigns its colors to the field, figure, border and band by one scheme (`:276-295`).

There are 15 houses, 6 captioned Simple (Crest, Moon, Summit, Lens, Spark, Grove) and 9 Heraldic (Winter, Lion, Storm, Dragon, Meadow, Iron, River, Sun, Vigil).
Each is a background of one to three colors, an accent, a field color, and a shape, figure and border with a few extras such as a finish or texture; the values are in `SpaceHouse.cs`.

### 2.6 Color wells and the color popover

A well is a 30 pt circle filled with its color or gradient (`…/ColorWell/CrestColorWell.swift:29,44-61`).
Background and Accent are the Space's first two colors; Pattern is the third.
While the sidebar is Solid, setting Background also sets Pattern to a "shade" of it: same hue and chroma, a step lighter, or darker for very light colors (`…/Branding/SpaceBranding.Wells.cs:76-84`, `…/ColorWell/Models/CrestColorHarmony.swift:131-136`).

Pressing a well opens a popover, 320 pt wide (260 minimum), anchored at the well, also on a phone (`CrestColorPopover.swift:99-170,323-371`). Top to bottom:

1. **Color wheel**: hue around (red at top, clockwise), vividness from the grey center to the rim, drawn at the chosen color's lightness under a dot grid. One handle per color (26 pt, chosen 36 pt). Pressing within 22 pt of a handle picks and drags it; pressing elsewhere springs the chosen handle there (`…/ColorWell/Components/CrestColorWheel.swift`, `…/ColorWell/Models/CrestColorWheelPoint.swift`; the axes are HSL hue, saturation and lightness).
2. **Row under the wheel**: a round **direction dial** at the left (only with 2 or 3 colors; drag, snaps within 4° of each 45°, otherwise whole degrees; 0° is rightward, 90° downward), **−** and **+** in the middle (1 to 3 colors), a **link** toggle at the right (only for gradients; on at every open) (`CrestColorPopover.swift:197-218`, `…/ColorWell/Components/CrestAngleKnob.swift`, `CrestColorCountControls.swift`, `CrestColorLinkToggle.swift`).
3. **Brightness** slider, no visible label, its track running black → color → white (`CrestColorPopover.swift:181-195`).
4. **Texture** slider, Background well only, its track showing grain (`:164-168`, `BrowserSpaceColorWells.swift:45-50`).
5. **Spectrum**: 12 named hue swatches around the wheel, in two rows when narrow (`:29-39,220-283,345-355`).
6. **Hex field** (`#RRGGBB`, monospaced; six digits apply as typed, three on Return or blur, unreadable text reverts) and the **system color picker**, no opacity (`:238-259`, `…/ColorWell/Components/CrestColorHexField.swift`). On iOS this row comes first, and while typing it is all the popover shows (`:101-109`).

Gradient behavior:

- **+** places the new color itself, turned and lightened from the ones present so that warm mixes stay clean and text contrast holds (`…/ColorWell/Models/CrestColorHarmony.swift`, `…/ColorWell/Models/CrestColorStops.swift:45-64`).
- **Linked**: dragging one color on the wheel, brightness or spectrum turns, scales and lightens the others with it. Hex and the system picker move only the chosen color (`CrestColorStops.swift:77-117`, `CrestColorPopover.swift:238-258`).
- **Every gradient is linear in this popover**: opening it rewrites a radial or angular gradient to linear (`CrestColorPopover.swift:122-126`). `Radial` and `Angular` still exist in the data and renderer (`…/ColorWell/CrestGradientKind.swift`, `…/Terms/SpaceGradientKind.cs`). This corrects the earlier note, which listed the kind as an editor control.

### 2.7 The 13 palettes ("Presets")

Each is a small swatch of the background with an accent dot and a name, in an adaptive grid (`BrowserSpacePalettePicker.swift`).
Applying one sets Background, Accent and texture and makes the crest follow the Space's colors; shape, emblem, pattern, intensity, fade and text mode stay (`CrestShared/Features/Spaces/Models/BrowserSpacePalette.swift:142-152`).
The names are Crest, Blossom, Lagoon, Lilac, Linen, Sunset, Ocean, Orchid, Citrus, Midnight, Forest, Ember and Plum; their values are in `BrowserSpacePalette.swift:10-104` and `…/Terms/SpacePalette.cs:13-80`.

The [earlier note](crest-theming-2026-12-01.md#3-concrete-contrast-failure-cases) records that Crest, Ocean and Orchid fail 4.5:1 for white text.

## 3. More Customization

A page in place of the main one, opening at its top (`BrowserCrestForge.swift:54-55,135-175`):

1. **‹** back button and the title "More Customization".
2. The **stage** again, with the part colors.
3. **Sidebar**: the pattern grid.
4. The sidebar settings.
5. The **crest editor** (section 4), only while the icon is a crest.

### 3.1 Sidebar patterns

Tiles, each a preview of the person's own colors under that pattern with its name (`:193-228`).
Choosing a non-solid pattern shows the Pattern well on the main page.
The nine are Solid (the default for templates and shuffle), Split, Bands, Diagonal, Chevron, Quartered, Stripes, Checkered and Lozenges; their geometry is in `…/Terms/SpaceBannerPattern.cs` and `BrowserSpaceBannerField.swift`.

### 3.2 Sidebar settings

All sliders run 0 to 100% continuously with a live percentage (`BrowserCrestForge.swift:205-242`, `…/Studio/BrowserCrestStudioControls.swift:76-89`).
Each row shows a small circular reset arrow once it differs from the default, also in the row's context menu (`CrestShared/DesignSystem/Components/CrestSettingRow/CrestSettingRow.swift:47-98`).
The default is the look of the house or scheme the Space started from, else the look when the editor opened (`BrowserCrestForge.swift:35-40`).

| Control | Effect |
| --- | --- |
| **Intensity** | Strength of the colored field over the system window background |
| **Readability fade** | A veil that darkens under light text and lightens under dark, stronger with the accessibility settings |
| **Folder colors** | How strongly folders' own colors tint their rows |
| **Texture** | Grain over the field; the same value as the popover's Texture slider |
| **Text** (segmented: Automatic, Light, Dark, System) | Automatic picks white or black by contrast over the painted colors; System follows the window |

Sources: `CrestShared/Features/Spaces/Components/BrowserSpaceBranding/BrowserSpaceBannerBackground.swift:29-117`, `…/Terms/SpaceTextColorMode.cs`, `…/Branding/ColorPalette.cs:37-82`, `SpaceHouse.cs:251-262`, `SpaceBranding.cs:33-48`, `CrestShared/DesignSystem/Components/CrestGrain/CrestTextureGrain.swift`.
Light or dark appearance is not here; it is a device-wide setting ([earlier note](crest-theming-2026-12-01.md#1-per-space-theme-controls-appearance-settings-and-storage)).

## 4. The crest editor

### 4.1 Icon, on the main page

`BrowserSpaceIconPicker` (`…/Forge/BrowserSpaceIconPicker.swift`), segmented **Crest / Symbol / Emoji**:

- **Crest**: the 15 houses' crests, captioned Simple and Heraldic, each drawn in the Space's current colors. Choosing one sets the crest only, never the colors (`:93-140`, `SpaceHouse.cs:225-240`).
- **Symbol**: a button opening a searchable SF Symbols catalog (a popover on Mac, a sheet when compact) (`…/Studio/BrowserSystemSymbolPicker.swift`).
- **Emoji**: a button opening the emoji picker (`BrowserSpaceIconPicker.swift:142-161`).

A Symbol or Emoji icon replaces the whole shield with a plain mark in the Accent.

### 4.2 Part colors, on the More Customization stage

Six 28 pt swatches under the caption "Crest": **Field, Second field, Band, Emblem, Border, Edge** (`…/Forge/BrowserCrestForgeColors.swift:7-29`, `BrowserCrestForgeStage.swift:106-223`).
For a Symbol or Emoji icon there is one, **Color**.

| Swatch | Follows the Space's | Drawn when |
| --- | --- | --- |
| Field | Pattern | there is a shape |
| Second field | Background | the field is divided |
| Band | Accent | a band is chosen |
| Emblem | Accent | the emblem is not None |
| Border | Accent | a border is chosen |
| Edge | Background | the shape has an edge or outline |

A drawn part opens the same color popover (gradients allowed, no texture).
An undrawn part is shown at 30% opacity, gives a hint ("Divide the field to use a second color") and on press jumps to the step that adds it.
The first edit copies all six worn colors into the crest's own 6-color palette, so a part's color never changes the sidebar; the row "The crest has colors of its own." then offers **Use Space Colors** (`BrowserCrestForgeColors.swift:141-183`, `BrowserCrestForge.swift:273-282`).

### 4.3 Steps

Six steps, **Shape, Field, Band, Emblem, Border, Finish** (`CrestShared/Features/Spaces/Models/BrowserCrestStudioStep.swift`).
The Mac and wide screens use one segmented step bar (`CrestMac/Features/Settings/Forge/BrowserPlatformCrestForgeStepBar.swift`).
A compact phone lists them as rows with an icon, name and current value, each opening its own page headed by the stage (`BrowserCrestForge.swift:246-266,307-319`; `CrestMobile/Features/Settings/MobileBrowserSettingsView/Components/MobileSpaceSettingsView/MobileSpaceSettingsView.swift`).

Each step but Emblem is a grid of tiles (adaptive 80 pt; the artwork is **the person's own crest with that one part changed**, 56 pt, with a name; the current one selected). There are no sliders (`:321-368`).
A part a crest already wears that is not offered stays in its grid (`:337-339`).

| Step | Offered (display name) | Source |
| --- | --- | --- |
| Shape | Shield, French Shield, Round, Seal, Hexagon, Octagon, Lozenge, Banner | `…/Forge/BrowserCrestForgeChoices.swift:7-11` |
| Field | Plain, Vertical, Horizontal, Diagonal, Chevron, Quartered, Bars | `:13-15`, `…/Terms/CrestFieldDivision.cs` |
| Band | None, Pale, Fess, Bend, Chevron, Cross, Saltire, Chief | `:17-19`, `…/Terms/CrestOrdinary.cs` |
| Border | None, Line, Double Line, Laurel, Sunburst, Double Ring, Beaded | `:21-23`, `…/Terms/CrestTrim.cs` |
| Finish | Flat, Shadow, Sheen, Embossed (surface plus shadow: flat+none, flat+soft, sheen+lifted, embossed+soft) | `:31-39` |
| Arrangement (inside Emblem) | One, Two, Three | `:25-27` |

In the data but not offered: shapes None, Rounded Square, Oval, Badge, Soft Shield, Soft Hexagon, Ribbon (the last three arrive through templates); fields Crossed, Wedges, Stripes, Checks; bands Bordure, Pall, Pile, Canton, Roundel; borders Shield and Seal; arrangements Four and Ring.

### 4.4 Emblem step

`…/Studio/BrowserCrestStudioEmblem.swift:38-74`:

- **Source** menu (with reset): **Heraldry, SF Symbol, Emoji, Monogram, None** (`…/Terms/CrestChargeKind.cs`). Switching applies at once, starting from `sparkles`, 🦁 or `C`.
- **Heraldry**: a "Find an emblem" search, a grid (84 pt) of the person's crest wearing each figure; the first 12, then "Browse all emblems (69)" / "Show fewer emblems"; no match suggests a symbol or monogram (`…/Emblems/BrowserCrestStudioHeraldicEmblemControls.swift`).
- Offered figures, in order: Dragon, Direwolf, Lion, Stag, Raven, Griffin, Eagle, Bear, Boar, Fox, Horse, Unicorn, Wyvern, Hydra, Serpent, Kraken, Seahorse, Scorpion, Bat, Falcon, Rose, Fleur-de-lis, Pine, Willow, Crossed Swords, Crossed Axes, Sword, Trident, Anchor, Castle, Scales, Dragon Head (the 32 with CC BY art); Hound, Paw, Hare, Bird, Fish, Beetle, Shell, Sun, Rising Sun, Crescent, Star, Sparkles, Lightning, Flame, Snowflake, Drop, Mountain, Tree, Leaf, Frond, Flower, Waves, Tower, Book, Key, Hammer, Compass, Sailboat, Crown, Horn, Banners (31 SF Symbols); Bright Star, Moon, Chevrons, Lens, Spark, Sprout (`…/Terms/CrestSymbol.cs:85-91`; Oak is kept but hidden).
- **SF Symbol**: the symbol catalog. **Emoji**: the emoji picker; it keeps its own colors, so the Emblem color does not tint it. **Monogram**: "One or two letters" (uppercased) and a **Serif / Sans** control.
- **Arrangement**: hidden when the source is None.

### 4.5 Fine measures with no control

The model clamps these, templates set some, and no offered view edits them: a search for the editor's slider and stepper builders at this commit finds only the Arrangement picker.
`BrowserCrestForgeChoices.swift:3-5` says the offered parts come "with no fine tuning".

They cover sizes, widths, counts, offsets and angles of the parts (`…/Terms/CrestMeasure.cs`).
So the Edge swatch's hint leads to Shape, where nothing adds an edge: only a template crest has one (read from source).

### 4.6 How a crest is drawn

Back to front (`…/CrestArt/BrowserSpaceCrestIcon.swift:20-87`): field (color, division, finish) clipped to the shape; band; outline; edge; border; figures; shadow.
Shapes, field divisions, bands, borders, finishes, shadows and figure placement are drawn by `…/Terms/CrestBackplate.cs`, `…/Terms/CrestFieldDivision.cs` and the files of `…/CrestArt/`.

## 5. Outlore today

Outlore has two separate editors, both stacked form rows in the Workshop and in Create a Realm.
**Crest** (`apps/app/src/crest/crestEditor.tsx`, `crestRules.ts`, `crestView.tsx`): a 40 pt shield, an emblem drop-down of 17 names (`foundation/emblems.tsx`), a hue drop-down of 36 degree values, and "Shuffle the Crest".
**Theme** (`apps/app/src/realms/appearance/`): Classic/Custom; Classic picks one of 7 themes; Custom has Base palette, Hue (24-value drop-down), Intensity and Contrast (11 stops), and on web and desktop Gradient (Solid/Linear/Radial/Angular), Angle (8 stops), 2 or 3 stops with a hue and lightness each, Texture and a 96 pt backdrop swatch; then Shuffle, Undo, Reset, and Appearance (System/Light/Dark).
Colors are never picked directly: they are derived in OKLCH and clamped for contrast (`foundation/deriveTokens.ts`, `customTokens.ts`).

| Crest control | Outlore has | Missing |
| --- | --- | --- |
| One editor: icon and colors together | Crest editor and theme editor on separate cards | The single Forge page |
| Live stage with large crest on the sidebar field | 40 pt crest; separate backdrop swatch | The stage |
| Name on the stage (phone) | Name field in the Identity card, with Rename | Inline name |
| Shuffle (whole look: crest and colors) | Two shuffles, one for each editor | One combined shuffle |
| Undo, 40 steps | Theme only, 40 per Realm (`themeHistory.ts`) | Crest Undo |
| Templates, 15, with undo notice | 7 Classic themes by name, no crest | Visual tiles that set both |
| Wells: Background, Accent, Pattern | Hue drop-downs | Free colors, wells |
| Popover: wheel, brightness, spectrum, hex, system picker | None | All of it |
| Gradient up to 3 colors, direction dial, link, harmony | 2–3 stops, angle in 45° steps, hue and lightness rows | Dial, link, auto-placed colors; Outlore's Radial/Angular is more than Crest's popover offers |
| Gradient on any color, including crest parts | Backdrop only | Per-color gradients |
| 13 palettes as swatches | 7 base palettes in a drop-down | The swatch grid and these palettes |
| Crest / Symbol / Emoji icon | Shield with a line emblem only | Symbol and emoji icons |
| 8 shapes | 1 shield | 7 |
| 7 field divisions | None | All |
| 8 bands | None | All |
| 69 figures with search; symbol, emoji, monogram, none | 17 line emblems by name | Gallery of previews, search, other sources, artwork |
| 1, 2 or 3 figures | 1 | Arrangement |
| 7 borders | A fixed rim | All |
| 4 finishes | Flat | Sheen, embossed, shadows |
| 6 part colors, Use Space Colors | One hue derives all | All |
| Choices shown as previews of your own crest | Text drop-downs | Galleries |
| 9 sidebar patterns | None | All |
| Intensity | Intensity (tint strength, 10% steps) | Continuous slider; different meaning |
| Readability fade | Contrast (shifts lightness) | No veil; contrast is enforced instead |
| Folder colors | Outlore has no folders | Not applicable as is |
| Texture | Texture, web and desktop, at most 35% opacity | Phone; Crest's maximum is 38% |
| Text Automatic/Light/Dark/System | None: ink is computed | Manual text tone |
| Per-setting reset arrow | "Reset" links on hue, intensity, gradient, angle, texture, contrast, stops; plus reset all | Reset to the template's value |
| Light/dark per device | Appearance per Realm | (Outlore differs by design) |
| More Customization sub-page, step bar or list | One long list | The two-level structure |

### What reproducing it would touch

- **Data**: `RealmCrest` is `{emblem, hue}` and the Custom theme stores hues, not colors (`packages/contracts/src/realms.ts:23-74`). Crest's look needs RGB colors with gradients and a full crest composition.
- **Specification** ([realm-workspaces](../capabilities/realm-workspaces/specifications.md), "Crest and theme" and acceptance 12): the Crest is specified as a shield colored from the Realm's hue with an emblem, and no theme may fail 4.5:1 for text or 3:1 for controls. Crest's free hex colors, readability fade at 0 and forced text tone can fail both. Copying "exactly" needs the owner to choose: keep the guarantee (clamp the picked colors, which changes what is shown) or drop it. State colors stay untinted either way unless that rule changes too. The [blueprint](../capabilities/realm-workspaces/blueprint.md) also says Custom is derived from hue and base palette.
- **Platforms**: SF Symbols, SwiftUI's color picker, glass buttons and haptics are Apple's; Outlore needs its own symbol set (31 offered figures, the laurel and the symbol source depend on it).
- **Earlier work**: Outlore had a Crest Studio with these steps (templates, shape, field, band, emblem, border, finish, colors; Shuffle, Undo) and 32 CC BY figures, removed in [CHG-0452](../changelog/0.1.9-Prototype.md#chg-0452--2026-11-18--realm-crests-are-removed-from-the-contracts-the-service-and-the-app) as costing more than it gave. Commit `932d1af3~1` holds `apps/app/src/crest/{crestStudio.tsx,crestShapes.ts,crestCharges.ts,crest-credits.md}` and `packages/contracts/src/crest.ts`. It followed an older Crest, so its parts need checking against this note.

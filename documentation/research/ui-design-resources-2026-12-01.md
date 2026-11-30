# UI design resources: which fit Outlore (2026-12-01)

Question (owner): of Taste Skill, Impeccable, UI Skills, shadcn/ui, Fluid Functionalism, Magic UI, Aceternity UI, React Bits, Uiverse, Rare UI, GSAP, Motion and 21st.dev, which could be useful here?

Method: each project's own site, and its GitHub page where the site did not say. Read 2026-12-01. Uiverse (HTTP 403) and Rare UI (HTTP 429) could not be read, and `gh api` failed on a certificate error in the sandbox, so licenses come from the GitHub pages. The fetch tool summarizes a page, so a claim marked "not stated" means the page did not say it, not that it is false.

## What Outlore is built on (from the repository, 2026-12-01)

- `apps/app` is Expo SDK 58 with React Native 0.88 and `react-native-web`; the desktop window loads its web build, and the Android APK is the same code ([apps/app/AGENTS.md](../../apps/app/AGENTS.md)).
- Styling is React Native `StyleSheet` and the app's own palettes (`foundation/theme.ts`, `palettes.ts`); no Tailwind, no CSS files, no component library. Motion is the built-in `Animated` API (`shell/phoneBar.tsx`, `sideMenu.tsx`, `phoneChooser.tsx`).
- Code that must differ by platform uses `*.web.tsx` files or `Platform.OS` (8 files today).
- Consequence: a library that ships React DOM elements and Tailwind classes cannot be dropped in; its ideas would have to be rewritten as React Native views.

## Verdicts

| Resource | What it is | Fit |
| --- | --- | --- |
| Impeccable | Agent skill with a design vocabulary and commands (critique, audit, typeset, layout, animate, polish…), a detector, a Chrome extension | **Most useful.** Works from the project's `DESIGN.md` and `PRODUCT.md`, so it adapts to the existing system. Its critique and audit commands suit review of what exists. Its examples are web (CSS tokens, Tailwind); on React Native it gives vocabulary and review, not checks. License not stated on its site; GitHub page did not load, so check before installing. |
| UI Skills | Catalog of agent skills (improve-ui, improve-animations, better-ui…) via `npx ui-skills` or an MCP; MIT | **Useful as a source of skills**, not wholesale. Its audits produce a plan for another agent instead of editing, which suits the iterate workflow. Some skills are React DOM or shadcn specific; pick by reading each. It also lists Impeccable. |
| Taste Skill | Agent skill that builds and checks pages in headless Chrome at three widths; MIT | **Low.** Built for websites (static page by default, browser checks). Never mentions React Native. Could check the web build in a browser, but the repository already has `playwright-cli` and `frontend-design`. |
| shadcn/ui | Copy-in React DOM components on Tailwind and Radix or Base UI; MIT | **Not usable as code** (DOM, Tailwind). Useful as a reference for component anatomy and accessibility. Its registry format is what 21st.dev and Aceternity publish into. |
| Motion (ex Framer Motion) | Animation library for React DOM, JS and Vue; MIT; 3.2 kB minimum | **Not for React Native.** Its page does not mention React Native or `react-native-web`; its scroll and layout features are web features. Outlore's `Animated` and `react-native-reanimated` (an Expo-recommended path to check) are the native choices. Could serve web-only code in `*.web.tsx` files, but that splits the animation code in two. |
| GSAP | DOM, SVG and canvas animation, now free through Webflow | **No.** Page does not mention React Native; its tools (ScrollTrigger, SplitText) are for the DOM. |
| Fluid Functionalism | 37 components plus "System8" foundations (hover, motion, sizes, surfaces, typography) | **Reference only.** Page does not state the stack or license; the Base UI primitive option suggests React DOM. Its hover and motion foundations are ideas to read. |
| Magic UI | 150+ animated components on React, Tailwind and Motion | **No**, as code. Landing-page effects, not an application shell. |
| Aceternity UI | 200+ animated landing-page components on React, Tailwind and Motion; free tier plus paid Pro | **No.** Same reasons; Pro is paid. |
| React Bits | Animated React components and backgrounds; MIT + Commons Clause | **No**, as code (DOM; some WebGL). The Commons Clause restricts selling, which matters under the requirement to respect upstream licenses. |
| 21st.dev | Community catalog of shadcn-registry components | **No**, as code. License is per component and not stated. |
| Uiverse | Community CSS/Tailwind elements | **Unchecked** (blocked). CSS elements would not run on React Native. |
| Rare UI | Not read (blocked) | **Unchecked.** |

## Recommendation

1. Try **Impeccable** first, for review: run its critique and audit on one screen (the phone bar is a good candidate) and see whether its advice survives translation to React Native. Verify its license first.
2. Skim the **UI Skills** catalog for motion and interaction skills (`improve-animations`) and keep only those that do not assume Tailwind or the DOM.
3. Treat the component libraries (shadcn/ui, Magic UI, Aceternity, React Bits, 21st.dev, Uiverse) as sources of ideas for patterns; do not add them, because nothing in them runs in Expo.
4. Do not add Motion or GSAP. If animation needs outgrow `Animated`, check `react-native-reanimated` against the Expo SDK 58 docs, as `apps/app/AGENTS.md` requires.

Not decided: whether to install any skill. Installing writes into `.claude/skills` and needs the owner's choice.

## Open checks

- Licenses of Impeccable and UI Skills' individual skills (site silent; its GitHub page did not load).
- Uiverse and Rare UI contents.
- Whether Reanimated is already present transitively (not in `apps/app/package.json` as of this note).

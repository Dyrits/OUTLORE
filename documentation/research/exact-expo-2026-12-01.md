# Exact (`expo/exact`): primary-source notes

Researched 2026-12-01 from a shallow clone (`--depth 50`) of [`expo/exact`](https://github.com/expo/exact) at commit `4f172cee6d936884574b1fb5a6b3af610a70955e` (committed `2026-12-01T00:25:03-08:00`, `"Scroll render bench: its two apps, qualification and calibration (#2254)"`) and the GitHub REST API read on 2026-12-01.
Paths below are relative to that commit unless prefixed with an Outlore path.
Nothing was installed, built, or run: no Rust toolchain setup, no Exact CLI build, no web or native host boot, and no live UI drive.

## Sources

- Repository `expo/exact`, branch `main`, commit `4f172cee6d936884574b1fb5a6b3af610a70955e`, shallow clone covering 50 commits from `2026-11-30` to `2026-12-01`.
- Top-level manifests and policies: `README.md`, `LICENSE`, `NOTICE`, `SECURITY.md`, `Cargo.toml`, `package.json`, `rust-toolchain.toml`.
- Rules and documentation: `rules/RULES.md`, `rules/DEFERRED.md`, `docs/start-here.md`, `docs/contract-for-agents.md`, `docs/diary.md`.
- Source and examples inspected: `scripts/exact.mjs`, `scripts/agent.mjs`, `grants/src/lib.rs`, `packages/child-process/README.md`, `apps/messages/README.md`, `apps/agents/README.md`.
- GitHub API, read 2026-12-01: `https://api.github.com/repos/expo/exact`, `/releases`, `/tags`, `/contributors`, `/languages`, and `/issues?state=open&per_page=30`.
- Outlore side: `AGENTS.md`, `apps/app/AGENTS.md`, `apps/app/package.json`, `documentation/outline.md`, `documentation/architecture.md`, `documentation/requirements.md`, `documentation/backlog.md`, and ADRs `0004`, `0009`, `0017`.

## What Exact is and the problem it solves

`README.md` describes Exact (package name `exact2` in `package.json`, workspace version `0.1.0` in `Cargo.toml`) as "The all-platform app framework. Agent native. Built for speed. No compromises."
It targets web, iOS, macOS, Android, Linux, and (early) Windows, plus tvOS, watchOS, Android TV, and a terminal host (`exact-terminal`), from a single declarative UI source (`README.md`).

Exact is built around three design bets (`README.md`):

- **Agent-native development loop.** A single 10-operation driver (`scripts/agent.mjs`: `tree`, `screenshot`, `tap`, `type`, `state`, `layout`, `logs`, `clock`, `prefer`, `perf`) operates every host with deterministic, seekable time (`clock +60000`, `clock settle`), paired with a one-command verification suite (`bun exact.mjs verify`) and a compact UI language (**Contract**) that reports up to 20 structured compiler diagnostics per run (`README.md`, `docs/start-here.md`).
- **Hard startup and reload budgets.** `rules/RULES.md` budgets 100 ms p50 cold start to interactive first frame, 100 ms p50 dev reload, zero app JavaScript executed before first pixel, a ~20 KB web runtime, and a 30-second warm blocking check gate (`bun scripts/gate.mjs`), with heavier suites running hourly and bisecting regressions automatically (`scripts/async.mjs`).
- **All-platform native presentation ("no tells").** Rather than drawing a lowest-common-denominator UI or bridging a JS runtime over views, Exact uses real browser DOM on web, real UIKit on iOS, real AppKit on macOS (no SwiftUI), hardware-accelerated HWUI `RenderNode`s with Material 3 styling plus native `EditText`/dialogs/Compose pickers on Android, and direct GPU/CPU rendering on Linux and Windows (`README.md`).
  Precedence is `author -> platform -> default`: leaving colors, typography, and control chrome unsaid lets each host draw its own native controls (`README.md`, `docs/start-here.md`).

Crucially, Exact is **not** a runtime or drop-in replacement for React Native or Expo apps.
`README.md` states explicitly under "Not yet, or out by design": "No JSX or React tier: Nothing runs JavaScript above the data seam" and "React Native and Flutter plugins do not work".

## Architecture, runtime requirements, and platforms

### Compilation and runtime pipeline

1. **Contract compiler (`contract/`).** UI, local state, derived values, actions, routes, and typed data shapes are written in `.contract` files using CSS layout/property names and indented view syntax (`README.md`).
   Four passes (`syntax` -> `types` -> `analyze` -> `lower`) compile `.contract` into a binary *plan* of tables and bytecode, with constant data baked at build time so the first frame paints with zero app JS (`README.md`).
   Views are strictly pure: no JavaScript, no I/O, no loops in actions, and no `await` (`README.md`).
2. **Web target (`host/web-js/`).** Compiles the plan ahead of time into one ES module over a ~20 KB DOM runtime; the browser handles layout, transitions, and painting directly, and SSR adopts the DOM in place instead of hydrating (`README.md`).
3. **Native runner and layout (`runner/`, `kernel/`, `motion/`).** On native hosts, a Rust VM executes the plan, manages keyed component instances, timers on a seekable clock, and the typed data seam (`README.md`).
   A columnar node arena computes web-standard CSS layout via a patched `taffy` (`vendor/taffy/`), with host text measurement (CoreText on Apple; patched `parley` and `fontique` on painted hosts; `README.md`, `Cargo.toml`).
4. **Native hosts (`host/`).** Apple hosts link a Rust static library under AppKit/UIKit presenters (`ExactKit`).
   Android replays Rust's paint stream onto HWUI `RenderNode`s alongside native `EditText`, `Dialog`/`PopupWindow`, and Compose pickers (`README.md`).
   Linux and Windows draw through Exact's shared painter (`host/painted/`, `host/ink/` with DirectX 11 on Windows; `README.md`).
5. **Typed data seam (`js/`, `logic/`, `data/`, `grants/`).** App logic runs behind a strict request/response seam (`answer(source, args, store, storage, native)`) in TypeScript (bundled by Rolldown and compiled ahead of time to Hermes bytecode on native hosts; browser JS on web), in Rust (native or Wasm), or as zero-JS declarative HTTP/GraphQL sources in Contract (`README.md`, `package.json`).
   Capability **grants** (`grants/src/lib.rs`) structurally gate network origins/schemes (`net.fetch`, `net.websocket`, `loopback`, `local-network`), whole-component filesystem prefixes (`app:/`, `doc:/`, `home:/`, `bundle:/`), SQLite (`sqlite.open`), Keychain/encrypted secrets (`secret.keep`), device APIs, and desktop child processes (`process.spawn`).
6. **Packages and on-demand artifacts (`packages/`, `gpu/`, `canvas/`, `textflow/`, `markdown/`, `game/`).** The workspace contains over 60 first-party packages under `packages/` (camera, notifications, passkeys, geolocation, maps, speech, recording, child-process, clipboard, push, etc.), while heavy capabilities (`wgpu` GPU canvases, Markdown editor, text-around-shapes, browser SQLite WASM, optional game engine) load on demand (`README.md`, `package.json`).

### JavaScript and networking constraints

- **Per-turn CPU budget.** On native hosts, each turn of a TypeScript data answer has a 100 ms CPU budget by default (configurable per source up to 1,000 ms via `turnBudgets`), requiring `await scheduler.yield()` in large parses (`docs/contract-for-agents.md:1498-1508`).
- **JS environment limits.** `rules/DEFERRED.md:34-45` (LLP 1195.000, ruled 2026-11-26) lifts some npm restrictions (warning on surviving DOM/Node globals after tree-shaking while keeping hard refusals on `.node` addons, unresolved `node:*` imports, and dynamic `require`/`import`) and adds a minimal frozen `process` shim plus `Blob`, `File`, `FormData`, `Request`, `Event`/`EventTarget`/`CustomEvent`, and `crypto.subtle` (HMAC, AES-GCM, PBKDF2, HKDF, RSASSA-PKCS1-v1_5 verify, Ed25519) on Hermes.
  Still explicitly out on Exact2: actor-owned `WebSocket`, `EventSource`, and `setInterval` (reserved for Exact3 LLP 1192) and global `Buffer` (`rules/DEFERRED.md:44-45`).
- **WebSockets and streaming.** Bidirectional WebSockets exist only through Contract's resource `fetch(url, { exactStream(event, socket) })` API, bounded to 16 network stream slots per native app (`docs/contract-for-agents.md:1470-1496`).
  `docs/contract-for-agents.md:1493-1495` lists bidirectional WebSocket support for "TypeScript on the web JS target, macOS, iOS and Linux" (Wasm and Rust sources are receive-only; Android and Windows bidirectional WebSocket status is unverified).
- **WebRTC is deferred.** `rules/DEFERRED.md:1470` explicitly lists `WebRTC` as out until a consumer asks.
- **Desktop child processes.** `@exact/child-process` (`packages/child-process/README.md`) runs on macOS and Linux only; Windows, iOS, tvOS, Android, and web return `NotSupportedError`.

### Runtime and build prerequisites

- **Rust** pinned to stable `1.99.1` (`rust-toolchain.toml`, updated within two weeks of each stable Rust release) plus `wasm32-unknown-unknown`, `wasm-bindgen`, and Binaryen (`README.md`).
- **Bun `1.4.2`** pinned in `package.json` (`engines.bun >= 1.4.2`); Node and npm are not required (`README.md`).
- **Xcode & Swift 6.4+** on macOS with macOS 26.0, iOS 27.1, or tvOS 27.0 SDKs for Apple builds; Linux/WSL 2 can cross-compile and sign iOS bundles using Swift 6.4.2, `xtool 1.24.0`, LLVM 23, `apple-codesign 0.29.0`, and an extracted Xcode 27.1 SDK, though running an iOS Simulator still requires macOS (`README.md`).
- **Android SDK**, `aarch64-linux-android` Rust target, and the Android Hermes bundle for Android builds (`README.md`).
- **Build times:** `README.md` reports a few minutes for the first web toolchain build (~100 ms incremental reloads), and 10–15 minutes on a laptop for a first native macOS or iOS build (1–2 minutes subsequent).
  A machine without Rust can build Contract/TypeScript web apps using matching prebuilt tools, whereas native builds require the Rust toolchain (`docs/start-here.md:56`).

### Platform status

| Platform | Status (`README.md`) | Notable gaps |
| --- | --- | --- |
| **Web** | Works (~20 KB DOM runtime) | Route-level code splitting open (`#2314`) |
| **macOS** | Works (AppKit + CoreText) | No packaged CLI/release; requires Swift 6.4+ / Xcode 27.1 |
| **iOS** | Works (UIKit + CoreText, Simulator & device) | Some device APIs still evolving (`#2348`, `#2437`) |
| **Linux** | Works (Wayland, DRM/KMS, headless) | Markdown editor shows plain source; no Thai/Lao/Khmer/Myanmar word segmenter |
| **Android** | Works (HWUI Canvas + Material 3 + native `EditText`/dialogs; 42 packages) | Material 3 control parity, physical TalkBack checks, and `verify android` layout/scroll checks still in progress; Markdown editor shows plain source |
| **Windows** | Early (DX11 `ink` or CPU painter; 11 packages) | Neutral look (Fluent 2 in progress); no update store/OTA; no `--variant`; `@exact/child-process` unsupported; `verify windows` incomplete; Markdown editor shows plain source |

## License, maintenance, and maturity

- **License: MIT** (`LICENSE`: "Copyright (c) 2026 650 Industries, Inc. (Expo)"; GitHub API `license.spdx_id: MIT`).
  `NOTICE` lists vendored third-party crates under MIT, Apache-2.0, and BSD-3-Clause (`taffy`, `parley`, `fontique`, `wgpu-hal`, `accesskit-windows`, `vello`, `rapier3d`, `ibex`) plus Material Symbols (Apache-2.0) and demo media/font licenses.
  The optional `snapback4/` backend client is omitted from the public repository and is not required (`README.md`).
  MIT is compatible with Outlore's Apache 2.0 requirement (`documentation/requirements.md`).
- **Age, popularity, and release cadence.** Created `2026-11-02T01:29:01Z` (~1 month old on 2026-12-01), with 5,454 stars, 180 forks, 63 open issues and PRs combined, **0 releases**, and **0 tags** (GitHub API, 2026-12-01).
  Issue/PR numbers exceed `#2441` within a single month.
- **Who maintains it.** Core Expo founders and engineers lead development: GitHub contributors list `ccheever` (Charlie Cheever, 3,427 contributions), `ide` (James Ide, 575), `ide-agent` (165), `hirbod` (96), `expo-tuft[bot]` (95), `eiiot` (66), `amandeepmittal` (62), `kmagiera` (Krzysztof Magiera, 38), `kadikraman` (8), and `alanjhughes` (7).
  The 50 commits in the shallow clone span less than two days (`2026-11-30` to `2026-12-01`), authored by James Ide (29), Charlie Cheever (14), Nathan Schroeder (3), Tosh Kumar Patel (2), `chess` (1), and Krzysztof Magiera (1).
  The codebase is ~70 MB Rust, ~30 MB Swift, ~30 MB JavaScript, ~4.7 MB Kotlin, ~1.8 MB Lean, and ~1.3 MB TypeScript (GitHub API `/languages`).
- **Maturity.** Explicitly pre-1.0 and unstable: `README.md` warns "Exact is pre-1.0 and changes daily. There is no packaged release, API stability guarantee, or backwards-compatibility layer yet — you build from a checkout of this repository", and `rules/RULES.md` enforces "Delete; don't deprecate. No compat shims, no migration paths, no legacy branches before 1.0."
  Architectural decisions live in numbered LLPs in the private `expo/exact-llp` repository (`README.md`).

## Public CLI, API, and installation

Exact has no npm, Homebrew, or Cargo package release; installation requires cloning `https://github.com/expo/exact` and running `bun scripts/exact.mjs setup` once to provision Rust targets, `wasm-bindgen`, Binaryen, Bun dependencies, Playwright's Chromium, offline crate caches, and attested Hermes bundles (`README.md`, `scripts/exact.mjs`).

Key CLI surfaces (`scripts/exact.mjs`, exposed as `bin.exact` via `bun link`, and `scripts/agent.mjs`):

- **Scaffolding and upgrades:** `exact new <path> [--name … --bundle-id … --with ios,android]` creates a standalone app (`app.contract`, `app.ts`, `app.json`, `app.test.contract`) linked to the local Exact checkout via `.exact/checkout`; `exact pattern <name>` writes starter templates; `exact update`, `exact contract migrate`, and `exact lock` upgrade apps after pulling Exact (`docs/start-here.md`).
- **Building and running:** `exact web`, `exact mac [--run]`, `exact ios [--run|--device|--prebuild]`, `exact android [--run|--bundle]`, `exact linux`, `exact windows [--run]`, `exact install`, `exact release`, `exact share`, and `scripts/deploy.mjs` / `scripts/push.mjs` for web deploys and signed OTA bundles (`README.md`, `docs/start-here.md`).
- **Compiler CLI:** `exact contract build [--json --errors-only]`, `types` (generates `app.contract.d.ts`), `rust`, `fmt`, `vocab`, `symbols`, and `verify` (`README.md`, `docs/start-here.md`).
- **Testing and agent driving:** `exact test <host>` runs `*.test.contract` across hosts; `exact verify [ios|android|windows]` runs tests, light/dark multi-width layout checks, accessibility tree checks (`tree --ax`), dynamic-type overflow checks, and (on iOS) scroll-feel checks; `scripts/agent.mjs` drives any built host with `tree`, `screenshot` (including pixel-diff `compare` and `over … every …` filmstrips), `tap`, `type`, `state`, `layout`, `logs`, `clock`, `prefer`, `perf`, and `trace` (`README.md`, `docs/start-here.md`, `scripts/agent.mjs`).
- **Feedback telemetry:** `exact feedback` maintains a local authoring diary in `.exact/diary/` by default (`ask` mode); nothing is sent to `https://exact-diaries.ccheever-0f6.workers.dev` unless the user approves or sets `always`, and `bun exact.mjs feedback never` or `EXACT_FEEDBACK=0` disables it completely (`README.md`, `docs/diary.md`).

## Fit with Outlore and what adoption would take

Outlore's current architecture (`documentation/architecture.md`, `documentation/outline.md`, `apps/app/AGENTS.md`) uses one Expo/React Native app (`apps/app`, 461 files across 16 feature folders plus the custom Kotlin `apps/app/modules/outlore-installer` module) whose web build runs in Electron and on the Cloudflare relay Worker, and whose native build ships as an Android arm64 APK.
The app shares `@outlore/contracts` (Effect 4 Schema), `@outlore/controller` (Effect 4), and `packages/channel` (Noise NK + WebSocket + direct WebRTC `PathLink`/`directUpgrade`) with the Node host service.
`documentation/backlog.md` (entry from 2026-11-14, CHG-0275) already flags `expo/exact` as "a clue only" to re-read once Outlore is more stable.

Adopting Exact for Outlore's interface today would require overcoming seven concrete blockers:

1. **Full UI rewrite into a moving pre-1.0 DSL.** With no JSX/React layer, all 461 files of `apps/app/src` would have to be rewritten in Contract and kept up with daily breaking changes (`README.md`, `rules/RULES.md`).
2. **Transport and Effect 4 mismatch.** Outlore's client uses Effect 4 (`@outlore/controller`), Noise NK, and long-lived authenticated WebSockets (`packages/channel`).
   Exact2 still excludes actor-owned `WebSocket`, `EventSource`, `setInterval` (deferred to Exact3 LLP 1192) and `Buffer` (`rules/DEFERRED.md:44-45`), enforces a 100 ms per-turn CPU budget on native hosts (`docs/contract-for-agents.md:1498`), and funnels sockets through Contract's `fetch(..., { exactStream })` resource seam.
3. **WebRTC is missing.** Outlore's ADR 0026 upgrades desktop, web, and Android pairings to direct WebRTC data channels (`werift`, browser `RTCPeerConnection`, `react-native-webrtc`) to stay within Cloudflare's free Durable Object limits (`documentation/requirements.md`, "Nearly free to run").
   Exact explicitly defers WebRTC (`rules/DEFERRED.md:1470`).
4. **Platform parity gaps on Windows and Android.** Outlore ships Windows x64 Electron installers and an Android arm64 APK today (`documentation/architecture.md`).
   Exact's Windows host is early (no update store, neutral controls, `@exact/child-process` returns `NotSupportedError`, incomplete `verify windows`), Android Material 3 parity and `verify android` are still in progress, and Exact's Markdown editor falls back to plain source on Linux, Windows, and Android (`README.md:543-557`), conflicting with `documentation/requirements.md` ("Same features in every app").
5. **Terminal emulator and custom Android modules.** Outlore's conversation terminal uses `@xterm/xterm` on web (`apps/app/package.json`) and plans mobile terminals (`documentation/backlog.md`); Exact has no terminal widget (its `host/terminal` runs Exact apps inside a terminal).
   Outlore's `outlore-installer` APK updater (`apps/app/modules/outlore-installer`) and Android `phone_*` control handlers (`apps/app/src/phone/`) would also need to be rewritten as Exact native modules.
6. **Rust toolchain and ADR 0017 conflict.** Outlore's ADR `0017-typescript-and-effect-no-rust.md` explicitly keeps Outlore in one TypeScript/Bun toolchain with no Rust.
   Exact requires Rust `1.99.1`, Xcode 27.1 / Swift 6.4+ for Apple, Binaryen, Hermes bundles, a ~250 MB / 20,000-file upstream checkout, and 10–15 minute cold native builds (`README.md`).
7. **Bundle-size and security trade-offs.** While Exact's ~20 KB web runtime and zero-JS first pixel would shrink Outlore's relay-served web bundle and eliminate Electron's shell weight on macOS/Linux, taking an unversioned `main`-branch dependency with a large Rust/Swift/Kotlin engine and private design docs (`expo/exact-llp`) introduces high churn and audit overhead; security fixes land only on `main` (`SECURITY.md`).

## Candidate uses, ideas to borrow, and alternatives

### Concrete ideas Outlore can borrow now (without adopting Exact)

- **One-command UI verification and deterministic driving (`scripts/agent.mjs`, `bun exact.mjs verify`).** Outlore's backlog and handoffs repeatedly defer narrow-window, phone-width, and dark/light visual checks (`documentation/backlog.md`, "Narrow windows and the mobile version").
  Borrowing Exact's pattern — a small fixed-verb Playwright/app driver (`tree`, `screenshot compare`, `tap`, `type`, `state`) plus a single `verify` script that checks light/dark mode, desktop and phone widths, accessibility names, and text overflow in one structured report — fits Outlore's existing web build with zero runtime change.
- **Fail-all fast blocking gate vs. slower verification lane (`rules/RULES.md`).** Outlore's `bun run typecheck` takes ~4 minutes across workspaces.
  Exact's rule — one fast blocking gate that reports all failures (no fail-fast) and an asynchronous heavy lane with automatic bisection — is a useful reference for keeping Outlore's pre-commit and CI loops fast.
- **Explicit capability grant strings (`grants/src/lib.rs`).** Exact's whole-component path-prefix checks, separate `loopback` vs. `local-network` vs. origin grants, and `development`-prefixed grants stripped from production builds are a clean reference for Outlore's connector, Vault, and `phone_*` capability boundaries.
- **Standalone loopback host + native shell validation (`apps/messages`, `apps/agents`).** Exact's own AI chat apps run a local loopback service (`service.ts`) that holds API keys outside the UI process — matching Outlore's ADR 0018 (`0018-host-service-runs-on-its-own.md`) and confirming that finishing ADR 0018 keeps Outlore free to swap or add a native UI shell later without touching the host service.

### Alternatives already used or considered in Outlore

- **Current stack:** One Expo/React Native app (`expo ~58.0.25`, `react-native 0.88.1`, `react-native-web`) + Electron desktop shell + Cloudflare relay serving the web build + signed Android arm64 APK (`ADR 0004`, `ADR 0009`, `ADR 0017`, `ADR 0018`, `ADR 0019`).
- **Previously rejected:** React + Vite (no native mobile path), Astro/Void (SSR-oriented), Foldkit (young, few libraries; `ADR 0009`), and Tauri / a Rust host core (rejected in `ADR 0017`).
- **Backlog desktop-shell alternatives:** Electrobun, or no desktop shell at all (standalone host + browser-installed web app), once ADR 0018 is complete (`documentation/backlog.md:113`).

## Recommendation and follow-up checks

**Recommendation: Borrow ideas; skip adoption for now (keep on the watchlist for post-1.0).**

Exact is a genuinely ambitious, fast-moving Expo project whose architecture (zero-JS first paint, native UIKit/AppKit/Material 3 without a JS bridge, ~20 KB web runtime, and a deterministic 10-op agent driver) directly addresses real pain points in cross-platform apps.
However, at 1 month old with no packaged release, daily breaking changes, no JSX/React layer, no WebRTC, no actor-owned `WebSocket`/`Buffer` until Exact3, early Windows support, and a heavy Rust + Swift toolchain that conflicts with ADR 0017, adopting it now would stall Outlore for months in exchange for an unstable foundation.

**Follow-up checks before reconsidering Exact:**

1. **Packaged, versioned release.** Exact ships a versioned CLI/runtime (1.0 or stable beta) with a deprecation/compatibility policy instead of requiring a daily-changing git checkout.
2. **Exact3 JS/networking parity.** LLP 1192 (actor-owned `WebSocket` and timers) lands and `@outlore/contracts` + Noise NK crypto bundle cleanly under Exact's Rolldown + Hermes pipeline without hitting the 100 ms turn ceiling.
3. **WebRTC or free-tier direct transport.** WebRTC data channels move off `rules/DEFERRED.md` (or Outlore settles an alternative direct-peer transport that preserves Cloudflare free-tier usage).
4. **Windows and Android parity.** Windows reaches Fluent 2 + update store + full `verify windows`, Android completes Material 3 + `verify android`, and rich Markdown editing works beyond web and Apple.
5. **Bounded prototype (after 1–4).** Build a small read-only Outlore quest/thread viewer in Contract talking to the standalone host's loopback WebSocket (ADR 0018) to measure cold start, web bundle size, build time, and agent-driver ergonomics against the Expo app before deciding on any migration.

## Unverified / not checked

- **No local install or build.** `bun scripts/exact.mjs setup`, Cargo/Swift/Gradle builds, `scripts/agent.mjs`, and `bun exact.mjs verify` were not executed.
- **Unverified performance claims.** Exact's 100 ms cold start, 100 ms dev reload, ~20 KB web runtime, and RealWorld ("Conduit") benchmark figures come from `README.md` and `rules/RULES.md` and were not independently measured.
- **Effect 4 and Noise bundling.** Whether `@outlore/contracts` (Effect 4 Schema) and Outlore's Noise NK crypto dependencies pass Exact's Rolldown tree-shaking and Hermes runtime checks (`LLP 1195.000`) was not tested.
- **Android and Windows bidirectional WebSockets.** `docs/contract-for-agents.md:1493-1495` names web JS, macOS, iOS, and Linux for bidirectional `exactStream` WebSockets; Android and Windows host source code was not audited for this capability.
- **Private design records and older git history.** Referenced `LLP` documents live in the private `expo/exact-llp` repository and could not be read; commits older than the 50-commit shallow clone window (`2026-11-30`) were not inspected.

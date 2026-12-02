# Handoff: Phone connectivity resilience

Supersedes: none
Workspace: OUTLORE (`.worktrees/phone-connectivity`, branch `fix/phone-connectivity`)

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Make phone and host connectivity over the Cloudflare Workers relay resilient to stalled handshakes, silent half-open TCP sockets after sleep or Wi-Fi/cellular switches, and long reconnect backoffs on app foregrounding, while keeping zero extra Cloudflare Durable Object cost so every user can reliably deploy their own Cloudflare Worker without needing a VPS.

## State

- Work commit `0a026e8b` ("Make phone and host relay connections resilient to stalls, half-open sockets, and app sleep") is rebased cleanly onto `origin/main` (`5efbc482`) with zero conflicts (verified via `git range-diff` and `git diff --check`).
- Implemented pong-verified keep-alive and on-demand `probe()` in `packages/relay/src/keepAlive.ts` and `packages/relay/src/client.ts`: 25s pings now close half-open sockets after a 10s pong deadline (5s for `probe()`), and `open()` times out stalled handshakes after 10s while also listening for `"close"` during `CONNECTING` (verified: 16/16 tests in `packages/relay/test/client.test.ts`).
- Wired `probe()` through `HostLink`, `Transport`, and `openBrowserTransport`, added `ServiceClient.wake()` in `apps/app/src/foundation/client.ts` (cancels pending backoff, resets failure count, or probes open transports), and added `useConnectivityWake` in `apps/app/src/foundation/useConnectivityWake.ts` for `AppState` `"active"`, `window` `"online"`, and `document` `"visibilitychange"` (verified: 13/13 tests in `apps/app/test/foundation/client.test.ts`).
- Added `iceconnectionstatechange` `"failed"` / `"closed"` handling in `packages/channel/src/directPeer.ts` for faster WebRTC failure detection on mobile and browsers.
- Verification proof written to `documentation/verification/2026-12-02-phone-connectivity-resilience.md` (verified: claims C1–C4 proven, C5 awaiting human judgment on a real phone).
- Pre-commit checks passed on the work commit: Biome (0 errors), 7-workspace typecheck (0 errors), and 233/236 affected Vitest files (1,958 passed, 3 skipped, 0 failed). Re-verified on the rebased tip `0a026e8b` with Biome (195 files, 0 errors) and 33/33 targeted tests.
- Open review findings: none blocking (`apps/app/src/foundation/client.ts` is 269 lines, 13 lines past the 256-line soft limit and well below the 512-line hard limit; left unsplit to avoid speculative surgery).
- Pushing `fix/phone-connectivity`, opening the PR against `main`, and manual testing on a paired Android phone remain.

## Decisions

- Keep Cloudflare Workers + Durable Objects Hibernation without adding a VPS: Cloudflare's `setWebSocketAutoResponse("ping", "pong")` answers both scheduled 25s pings and foreground `probe()` pings without waking the Durable Object (zero extra DO requests or duration).
- Keep the 1s–30s exponential retry backoff for background retries per `device-pairing` specifications; only explicit foreground / network-online `wake()` cancels backoff and resets `failures` to `0`, and `hasGivenUp` links ignore `wake()`.

## Next

1. Review and merge the pull request for `fix/phone-connectivity` into `main`.
2. Build/install on a paired Android phone and verify claim C5 (Wi-Fi ↔ cellular handoff, app background/foreground, and host sleep/wake against the Cloudflare Workers relay).
3. Delete the `.worktrees/phone-connectivity` worktree once the PR is merged.

## Open questions

- Does the owner's live Cloudflare Workers relay hit any edge rate-limit or free-tier quota issues under real phone usage, or were all observed hangs caused by the client/host half-open sockets and backoff fixed here? Answerable by testing this branch on a real phone and inspecting Cloudflare Worker metrics if issues persist.

## Sources

- Work commit: `0a026e8b` (`fix/phone-connectivity`, rebased onto `origin/main` `5efbc482`)
- Verification proof: `documentation/verification/2026-12-02-phone-connectivity-resilience.md`
- Specifications and ADRs: `documentation/capabilities/device-pairing/specifications.md`, `documentation/architecture-decision-record/0016-shared-relay-on-the-owners-free-cloudflare-account.md`, `documentation/architecture-decision-record/0026-direct-webrtc-channels-with-werift-and-relay-fallback.md`

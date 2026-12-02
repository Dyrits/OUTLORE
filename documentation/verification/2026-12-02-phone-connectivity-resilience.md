# Proof: Phone connectivity resilience

- **Verdict:** proven (automated transport, keep-alive, and wake behavior); real-device cellular/Wi-Fi handoff remains awaiting human judgment
- **Work:** working tree on `9e2640bf` (`fix/phone-connectivity`)
- **Agreement:** Owner request ("I still have issues with phone connectivity sometimes or it takes long to connect. Can you check what is happening and try to make it more resilient and stable... I'd like each user to be able to reliably deploy their own cloudflare, only, if possible."), [device-pairing specifications](../capabilities/device-pairing/specifications.md), [ADR 0016](../architecture-decision-record/0016-shared-relay-on-the-owners-free-cloudflare-account.md), and [ADR 0026](../architecture-decision-record/0026-direct-webrtc-channels-with-werift-and-relay-fallback.md).
- **Environment:** macOS (arm64), Bun 1.4.4, Vitest 5.1.1, TypeScript 6.0.3, Biome 2.6.8, local `ws` / `NodeRelay` test servers with Effect `TestClock` and Vitest fake timers.
- **Date:** 2026-12-02

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | A stalled WebSocket handshake to the relay times out after 10 seconds, closes the socket, and fails with `ConnectFailure("unreachable")` on both client and host. | Owner request, diff (`packages/relay/src/client.ts`) | proven |
| C2 | A half-open relay socket that receives no `"pong"` (or any inbound frame) within 10 seconds of a scheduled 25-second `"ping"` is immediately reported closed (`1006`) and closed locally on both host and client, while a healthy relay answering `"pong"` keeps the socket open. | Owner request, ADR 0016, diff (`packages/relay/src/keepAlive.ts`) | proven |
| C3 | Calling `probe()` on a relay connection sends `"ping"` immediately and closes a silent socket after 5 seconds with code `1006`. | Owner request, diff (`packages/relay/src/keepAlive.ts`, `packages/relay/src/client.ts`) | proven |
| C4 | Calling `ServiceClient.wake()` (wired to `AppState` `"active"` on mobile and `"online"` / `visibilitychange` on web) cancels any pending host retry backoff, resets failure count so the next transient retry waits 1 second instead of 30 seconds, probes an open transport immediately, and does nothing after `hasGivenUp`. | Owner request, device-pairing specifications, diff (`apps/app/src/foundation/client.ts`, `useConnectivityWake.ts`) | proven |
| C5 | Real-world phone reconnection across cellular/Wi-Fi handoffs and app backgrounding against a Cloudflare Workers relay feels prompt and stable. | Owner request | awaiting human judgment |

## Evidence

### C1: Bounded WebSocket `open()` handshake timeout

- **Check:** `bunx vitest run packages/relay/test/client.test.ts` (`fails with unreachable and closes when the WebSocket handshake stalls`)
- **Shown able to fail:** Before the fix (`9e2640bf`), `connectivityRepro.test.ts` forked `connectClient` and `connectHost` against a stalled `WebSocket` and advanced `TestClock` by 20,000 ms; both fibers stayed `undefined` (hung indefinitely) and failed 2/2.
- **Result:** Passes on end state; fails at exactly 10,000 ms (`9_999` still pending, `+1` completes with `{ kind: "unreachable" }` and `closed === 1`).
- **Reproduced:** Rerun cleanly from worktree shell; 16/16 tests in `packages/relay/test/client.test.ts` passed.

### C2: Scheduled ping/pong detection of half-open sockets

- **Check:** `bunx vitest run packages/relay/test/client.test.ts` (`closes a half-open socket after a scheduled ping receives no pong, on both host and client` and `pings the relay every 25 seconds while the connection is open, as a host`)
- **Shown able to fail:** Before the fix (`9e2640bf`), `connectivityRepro.test.ts` connected both `connectClient` and `connectHost` to a silent WebSocket server and advanced `TestClock` by 40,000 ms; neither closed (`expected +0 to be 1`), failing 2/2.
- **Result:** Passes on end state; both host and client remain open at 34,999 ms and close at 35,000 ms (25,000 ms interval + 10,000 ms pong deadline) with client close code `1006`.
- **Reproduced:** Rerun cleanly from worktree shell; matched.

### C3: On-demand `probe()` liveness check

- **Check:** `bunx vitest run packages/relay/test/client.test.ts` (`closes a half-open socket when ping receives no pong, and probes immediately on demand`)
- **Shown able to fail:** Before the fix (`9e2640bf`), `ClientConnection` had no `probe()` method and `keepAlive` could not be woken early.
- **Result:** Passes on end state; `connection.probe()` sends `"ping"` immediately, stays open at 4,999 ms, and closes at 5,000 ms with close code `1006`.
- **Reproduced:** Rerun cleanly from worktree shell; matched.

### C4: `ServiceClient.wake()` cancels backoff and probes open transports

- **Check:** `bunx vitest run apps/app/test/foundation/client.test.ts` (`wakes a backed-off host link immediately and resets its retry delay` and `probes an open transport immediately on wake, and ignores wake after giving up`)
- **Shown able to fail:** Before the fix (`9e2640bf`), `ServiceClient` had no `wake()` method and no `AppState` / `online` / `visibilitychange` hook.
- **Result:** Passes on end state; `wake()` opens immediately during a 16-second backoff, resets the next failure delay to 1,000 ms, invokes `transport.probe()` once when open, and does nothing after a `4002` refused close.
- **Reproduced:** Rerun cleanly from worktree shell; 13/13 tests in `apps/app/test/foundation/client.test.ts` passed.

### C5: Live phone handoff against Cloudflare Workers relay

- **Check:** Manual check on an Android phone paired to the host over the Cloudflare Workers relay across Wi-Fi ↔ cellular transitions and background/foreground cycles.
- **Shown able to fail:** Not runnable from the local sandbox.
- **Result:** Awaiting human judgment on device.
- **Reproduced:** Not applicable in sandbox.

## Regressions

| Check | Command | Starting commit | End state |
| --- | --- | --- | --- |
| Connectivity test suites (70 files) | `bunx vitest run packages/relay/test/ packages/channel/test/ packages/controller/test/ packages/service/test/remote/ apps/app/test/foundation/` | not run | pass (692 passed, 6 skipped, 0 failed) |
| Typecheck (`channel`, `relay`, `controller`) | `bun run --filter @outlore/channel --filter @outlore/relay --filter @outlore/controller typecheck` | not run | pass (0 errors, including `tsconfig.worker.json`) |
| Typecheck (`app`) | `bun run --filter app typecheck` | not run | pass (0 errors) |
| Typecheck (`@outlore/service`) | `bun run --filter @outlore/service typecheck` | not run | pass (0 errors) |
| Biome lint & format | `bunx biome check packages/relay packages/channel packages/controller apps/app/src/foundation apps/app/test/foundation packages/service/test/remote/hostLink.test.ts packages/service/test/remote/pairingDrop.test.ts` | not run | pass (0 errors) |

## Not proven

- **C5** (`awaiting human judgment`): Real cellular/Wi-Fi handoff and phone backgrounding against a live Cloudflare Workers relay cannot be exercised from the local sandbox; verify on a paired phone once the branch is built.

## Reproduce

```sh
bunx vitest run packages/relay/test/client.test.ts apps/app/test/foundation/client.test.ts
bunx vitest run packages/relay/test/ packages/channel/test/ packages/controller/test/ packages/service/test/remote/ apps/app/test/foundation/
bun run --filter @outlore/channel --filter @outlore/relay --filter @outlore/controller --filter @outlore/service --filter app typecheck
bunx biome check packages/relay packages/channel packages/controller apps/app/src/foundation apps/app/test/foundation
```

## New files

- `documentation/verification/2026-12-02-phone-connectivity-resilience.md`
- `packages/relay/src/keepAlive.ts`
- `apps/app/src/foundation/useConnectivityWake.ts`

import { Deferred, Effect, Fiber } from "effect";

/** A text frame the relay answers without waking its room: it keeps a path through a mobile network or a NAT open. */
export const keepAliveMillis = 25_000;

/**
 * How often a watch link pings (realm-workspaces, Batch 5, ADR 0034): it only learns how much another host's Realms need
 * the owner, so it keeps its path open at a fifth of a full link's cost to the shared relay (ADR 0016).
 */
export const watchKeepAliveMillis = 120_000;

/** How long a scheduled ping waits for a pong or any frame before treating the socket as half-open and closing it. */
export const pongTimeoutMillis = 10_000;

/** How long an on-demand liveness probe (for example on app foreground) waits for a reply before closing the socket. */
export const probeTimeoutMillis = 5_000;

/** How long a WebSocket handshake to the relay may stay in CONNECTING before failing as unreachable. */
export const openTimeoutMillis = 10_000;

/** The WebSocket surface `keepAlive` uses; optional methods let minimal fakes omit them. */
export type KeepAliveSocket = Pick<WebSocket, "addEventListener" | "readyState" | "send"> & {
  readonly close?: (code?: number, reason?: string) => void;
  readonly removeEventListener?: WebSocket["removeEventListener"];
};

/**
 * Runs periodic ping/pong liveness checks on an open relay socket, one every `intervalMillis`, and exposes `probe` to
 * check liveness immediately. A half-open socket that stops answering is reported through `onTimeout` and closed right
 * away instead of hanging.
 */
export const createKeepAlive = (
  socket: KeepAliveSocket,
  onTimeout?: () => void,
  intervalMillis: number = keepAliveMillis,
) => {
  let wake: (() => void) | null = null;
  let isProbePending = false;
  let pong: (() => void) | null = null;

  const probe = () => {
    if (socket.readyState !== WebSocket.OPEN) return;
    isProbePending = true;
    const trigger = wake;
    wake = null;
    trigger?.();
  };

  const closeDeadSocket = () => {
    onTimeout?.();
    if (socket.readyState === WebSocket.OPEN) {
      try {
        socket.close?.(4000, "keepalive timeout");
      } catch {
        // already closing or closed
      }
    }
  };

  const effect: Effect.Effect<void> = Effect.suspend(() => {
    if (socket.readyState !== WebSocket.OPEN) return Effect.void;
    const closed = Deferred.makeUnsafe<void>();
    const onMessage = () => {
      const resolve = pong;
      pong = null;
      resolve?.();
    };
    const onClose = () => {
      Deferred.doneUnsafe(closed, Effect.void);
    };
    socket.addEventListener("message", onMessage);
    socket.addEventListener("close", onClose, { once: true });

    const waitForNextPing = Effect.callback<void>((resume) => {
      if (isProbePending) {
        resume(Effect.void);
        return;
      }
      wake = () => resume(Effect.void);
      return Effect.sync(() => {
        wake = null;
      });
    }).pipe(Effect.raceFirst(Effect.sleep(intervalMillis)));

    const pingAndWaitPong = Effect.gen(function* () {
      const isProbe = isProbePending;
      isProbePending = false;
      if (socket.readyState !== WebSocket.OPEN) return false;
      const waitForPong = Effect.callback<void>((resume) => {
        pong = () => resume(Effect.void);
        return Effect.sync(() => {
          pong = null;
        });
      });
      // Register the pong waiter before sending so a synchronous reply from a fake socket is never missed.
      const waiting = yield* Effect.forkChild(waitForPong, { startImmediately: true });
      try {
        socket.send("ping");
      } catch {
        waiting.interruptUnsafe();
        closeDeadSocket();
        return false;
      }
      const isAlive = yield* Fiber.join(waiting).pipe(
        Effect.as(true),
        Effect.timeoutOrElse({
          duration: isProbe ? probeTimeoutMillis : pongTimeoutMillis,
          orElse: () => Effect.succeed(false),
        }),
      );
      if (!isAlive) {
        closeDeadSocket();
        return false;
      }
      return true;
    });

    const loop = Effect.gen(function* () {
      while (true) {
        yield* waitForNextPing;
        const isAlive = yield* pingAndWaitPong;
        if (!isAlive) return;
      }
    });

    return loop.pipe(
      Effect.raceFirst(Deferred.await(closed)),
      Effect.ensuring(
        Effect.sync(() => {
          wake = null;
          pong = null;
          socket.removeEventListener?.("message", onMessage);
        }),
      ),
    );
  });

  return { effect, probe };
};

/** Pings the relay at a fixed interval until the socket closes or stops answering; a socket that is not open when this starts ends at once. */
export const keepAlive = (socket: KeepAliveSocket, onTimeout?: () => void) => createKeepAlive(socket, onTimeout).effect;

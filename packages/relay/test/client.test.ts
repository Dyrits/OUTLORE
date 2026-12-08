import { describe, expect, it, vi } from "vitest";
import { closingFrame } from "../src/roomFrames.ts";
import { claimProtocolOf, relayProtocol } from "../src/route.ts";
import { closedLocally, connectClient, connectHost, opened, serve } from "./fixtures/stubRelay.ts";
import { room } from "./fixtures/wsClient.ts";

describe("a client of the relay", () => {
  it("learns why the relay closed it from the frame, while the connection is still open", async () => {
    const relayOrigin = await serve((socket) => socket.send(closingFrame(1013, "host offline")));
    const connected = await connectClient({ relayOrigin, room });
    if (!connected.ok) throw new Error("not connected");
    const ended = new Promise<void>((resolve) => connected.value.carrier.onClose(resolve));
    await ended;
    expect(connected.value.closeCode()).toBe(1013);
  });

  it("reads the frame even when it arrives before anyone is listening", async () => {
    const relayOrigin = await serve((socket) => socket.send(closingFrame(1001, "host left")));
    const connected = await connectClient({ relayOrigin, room });
    if (!connected.ok) throw new Error("not connected");
    await vi.waitFor(() => expect(connected.value.closeCode()).toBe(1001));
    let told = 0;
    connected.value.carrier.onClose(() => {
      told += 1;
    });
    expect(told).toBe(1);
  });

  it("tells its listeners once when the frame and the close both arrive", async () => {
    const relayOrigin = await serve((socket) => {
      socket.send(closingFrame(1001, "host left"));
      socket.close(1001, "host left");
    });
    const connected = await connectClient({ relayOrigin, room });
    if (!connected.ok) throw new Error("not connected");
    let told = 0;
    connected.value.carrier.onClose(() => {
      told += 1;
    });
    await closedLocally(opened[0]);
    expect(told).toBe(1);
    expect(connected.value.closeCode()).toBe(1001);
  });

  it("does not take a pong, a stray text, or a frame that is not a closing for the end", async () => {
    const relayOrigin = await serve((socket) => {
      socket.send("pong");
      socket.send("hello");
      socket.send('{"closing":7}');
      // Frames arrive in order: once this one is read, the three before it were handled.
      socket.send(new Uint8Array([1]));
    });
    const connected = await connectClient({ relayOrigin, room });
    if (!connected.ok) throw new Error("not connected");
    let told = 0;
    connected.value.carrier.onClose(() => {
      told += 1;
    });
    await new Promise<void>((resolve) => connected.value.carrier.onMessage(() => resolve()));
    expect(told).toBe(0);
    expect(connected.value.closeCode()).toBeNull();
  });
});

describe("a host of the relay", () => {
  it("learns why the relay closed it from the frame, while the connection is still open", async () => {
    const relayOrigin = await serve((socket) => socket.send(closingFrame(1008, "claim mismatch")));
    const connected = await connectHost({ claim: new Uint8Array(32).fill(7), relayOrigin, room });
    if (!connected.ok) throw new Error("not connected");
    const ended = new Promise<{ code: number; reason: string }>((resolve) =>
      connected.value.onClose((code, reason) => resolve({ code, reason })),
    );
    expect(await ended).toEqual({ code: 1008, reason: "claim mismatch" });
  });

  it("tells its listener once when the frame and the close both arrive", async () => {
    const relayOrigin = await serve((socket) => {
      socket.send(closingFrame(1012, "replaced"));
      socket.close(1012, "replaced");
    });
    const connected = await connectHost({ claim: new Uint8Array(32).fill(7), relayOrigin, room });
    if (!connected.ok) throw new Error("not connected");
    const seen: number[] = [];
    connected.value.onClose((code) => seen.push(code));
    await closedLocally(opened[0]);
    expect(seen).toEqual([1012]);
  });
});

describe("a host's claim on the wire", () => {
  const claim = Uint8Array.from({ length: 24 }, (_, index) => index + 1);

  it("travels in the subprotocols and not in the address", async () => {
    let seen: { protocols: string | undefined; url: string | undefined } | null = null;
    const relayOrigin = await serve((_socket, request) => {
      seen = { protocols: request.headers["sec-websocket-protocol"], url: request.url };
    });
    const result = await connectHost({ claim, relayOrigin, room });
    expect(result.ok).toBe(true);
    await vi.waitFor(() => expect(seen).not.toBeNull());
    expect(seen).toEqual({
      protocols: `${relayProtocol}, ${claimProtocolOf(claim)}`,
      url: `/r/${room}?role=host`,
    });
    if (result.ok) expect(result.value.isUsingLegacyClaim).toBe(false);
  });

  // A relay of an earlier release: it knows only the address form, so it turns away a connection that offers subprotocols.
  const earlier = {
    verifyClient: (info: { req: import("node:http").IncomingMessage }) => !info.req.headers["sec-websocket-protocol"],
  };

  it("does not fall back to the address by itself: an earlier relay is unreachable", async () => {
    const relayOrigin = await serve(() => {}, earlier);
    expect(await connectHost({ claim, relayOrigin, room })).toEqual({ kind: "unreachable", ok: false });
  });

  it("falls back to the address form for a relay of an earlier release, when told to, and says so", async () => {
    const urls: (string | undefined)[] = [];
    const relayOrigin = await serve((_socket, request) => urls.push(request.url), earlier);
    const result = await connectHost({ claim, relayOrigin, room, shouldFallBackToLegacyClaim: true });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.isUsingLegacyClaim).toBe(true);
    await vi.waitFor(() => expect(urls).toHaveLength(1));
    expect(urls[0]).toMatch(/^\/r\/[^?]+\?claim=[A-Za-z0-9_-]+&role=host$/);
  });

  it("does not use the address when the subprotocol form worked", async () => {
    const urls: (string | undefined)[] = [];
    const relayOrigin = await serve((_socket, request) => urls.push(request.url));
    await connectHost({ claim, relayOrigin, room, shouldFallBackToLegacyClaim: true });
    await vi.waitFor(() => expect(urls).toHaveLength(1));
    expect(urls[0]).not.toContain("claim=");
  });
});

import { describe, expect, it } from "vitest";
import { type RtcConnection, rtcPeers } from "../src/directPeer.ts";

class FakeChannel {
  binaryType = "arraybuffer";
  bufferedAmount = 0;
  bufferedAmountLowThreshold = 0;
  closeCalls = 0;
  onclose: ((event: unknown) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onopen: ((event: unknown) => void) | null = null;
  readyState = "open";
  close() {
    this.closeCalls += 1;
    // Intentionally leave readyState "open" to exercise a stack that does not flip readyState immediately.
  }
  send() {}
}

class FakeRtcConnection implements RtcConnection {
  static latest: FakeRtcConnection | null = null;
  readonly channel = new FakeChannel();
  readonly listeners = new Map<string, Array<(event: unknown) => void>>();
  connectionState = "connected";
  iceConnectionState = "connected";
  iceGatheringState = "complete";
  localDescription = { sdp: "v=0", type: "offer" };
  closeCalls = 0;
  events: string[] = [];

  constructor() {
    FakeRtcConnection.latest = this;
  }

  addEventListener(type: string, listener: (event: unknown) => void) {
    const list = this.listeners.get(type) ?? [];
    list.push(listener);
    this.listeners.set(type, list);
  }

  emit(type: string) {
    for (const listener of this.listeners.get(type) ?? []) listener({});
  }

  close() {
    this.closeCalls += 1;
    this.events.push("connection.close");
  }

  createAnswer = async () => ({ sdp: "v=0", type: "answer" });
  createDataChannel = () => this.channel;
  createOffer = async () => ({ sdp: "v=0", type: "offer" });
  setLocalDescription = async () => {};
  setRemoteDescription = async () => {};
}

describe("WebRTC peer teardown on ICE failure", () => {
  it("closes the carrier and connection before notifying onClosed, and rejects opened() once closed", async () => {
    const peers = rtcPeers(async () => FakeRtcConnection);
    const peer = await peers.open({ gatherMillis: 100, stunServers: [] });
    const connection = FakeRtcConnection.latest;
    if (connection === null) throw new Error("expected fake connection");

    const order: string[] = [];
    const carrier = await peer.opened();
    carrier.onClose(() => order.push("carrier.onClose"));
    peer.onClosed(() => order.push("peer.onClosed"));

    connection.iceConnectionState = "failed";
    connection.emit("iceconnectionstatechange");

    expect(connection.channel.closeCalls).toBe(1);
    expect(connection.closeCalls).toBe(1);
    expect(order).toEqual(["carrier.onClose", "peer.onClosed"]);
    expect(connection.events).toEqual(["connection.close"]);

    // Even though the fake channel still reports readyState === "open", opened() rejects because the peer ended.
    await expect(peer.opened()).rejects.toThrow("the connection ended before the channel opened");
  });

  it("runs idempotent teardown once across repeated ICE and connection failures", async () => {
    const peers = rtcPeers(async () => FakeRtcConnection);
    const peer = await peers.open({ gatherMillis: 100, stunServers: [] });
    const connection = FakeRtcConnection.latest;
    if (connection === null) throw new Error("expected fake connection");

    let closed = 0;
    peer.onClosed(() => {
      closed += 1;
    });

    connection.iceConnectionState = "failed";
    connection.emit("iceconnectionstatechange");
    connection.connectionState = "failed";
    connection.emit("connectionstatechange");
    peer.close();

    expect(connection.channel.closeCalls).toBe(1);
    expect(connection.closeCalls).toBe(1);
    expect(closed).toBe(1);
  });
});

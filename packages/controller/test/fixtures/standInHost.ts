import { type Carrier, generateKeyPair } from "@outlore/channel";
import { connectHost, type HostConnection, startNodeRelay } from "@outlore/relay";
import { Effect } from "effect";
import type { HostLinkRecord, PairedHostStore } from "../../src/index.ts";

// A real local relay and a stand-in host that handles each joining client as a test says, for the controller's links.

/** The room the stand-in host holds. */
export const room = "abcdefghijklmnopqrstuvwxyz012345";
/** The settings of the controller under test. */
export const settings = { kind: "desktop", release: "development", shouldAllowLocalRelay: true } as const;

/** One client of the host's room as the secure channel's carrier. */
const carrierOf = (connection: HostConnection, clientId: string) => {
  const messages: Array<(data: Uint8Array) => void> = [];
  const closes: Array<() => void> = [];
  connection.onClientData((from, data) => {
    if (from === clientId) for (const listener of messages) listener(data);
  });
  connection.onClientLeft((from) => {
    if (from === clientId) for (const listener of closes) listener();
  });
  return {
    close: () => connection.closeClient(clientId),
    onClose: (listener) => void closes.push(listener),
    onMessage: (listener) => void messages.push(listener),
    send: (data) => connection.sendToClient(clientId, data),
  } satisfies Carrier;
};

/** A relay, a host that handles each joining client as `onClient` says, and a store with one paired host. */
export const world = (
  onClient: (carrier: Carrier, host: ReturnType<typeof generateKeyPair>) => void,
  relayOptions: Parameters<typeof startNodeRelay>[0] = {},
) =>
  Effect.gen(function* () {
    const relay = yield* startNodeRelay(relayOptions);
    const relayOrigin = `http://127.0.0.1:${relay.port}`;
    const host = generateKeyPair();
    const connection = yield* connectHost({ claim: new Uint8Array(32).fill(7), relayOrigin, room });
    connection.onClientJoined((clientId) => onClient(carrierOf(connection, clientId), host));
    const record: HostLinkRecord = {
      deviceId: "device",
      deviceToken: "token",
      hostName: "Host",
      hostPublicKey: host.publicKey,
      relayOrigin,
      room,
    };
    const store: PairedHostStore = {
      link: async () => record,
      save: async () => {
        throw new Error("not used");
      },
      touch: async () => {},
    };
    return { store };
  });

import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { crestLabelOf, crestPillRealmsOf } from "../../../apps/app/src/crest/crestPillRealms.ts";
import { ServiceClient } from "../../../apps/app/src/foundation/client.ts";
import { hostEndpointOf } from "../../../apps/app/src/foundation/hosts.ts";
import { type OpenTransport, socketTransport } from "../../../apps/app/src/foundation/transport.ts";
import { createHostWatcher } from "../../../apps/app/src/realms/hostWatcher.ts";
import { followNeedsOwner, needsOwnerWithLive } from "../../../apps/app/src/realms/liveNeedsOwner.ts";
import { createMemoryCardStorage } from "../../../apps/app/src/realms/realmCards.ts";
import { createRealmStore } from "../../../apps/app/src/realms/realmStore.ts";
import { Effect, Layer, Stream } from "../../../packages/service/node_modules/effect/dist/index.js";
import { startNodeRelay } from "../../../packages/relay/src/index.ts";
import { fakeHarnessLayer, Service, serveLoopback, serviceLayer } from "../../../packages/service/src/index.ts";
import { HostPresence } from "../../../packages/service/src/remote/presence.ts";
import { startCountingRelay } from "./countingRelay.ts";

// What one watch link costs the relay, and what it brings to the screen (realm-workspaces task 57): two whole services
// on throwaway folders, joined by the local Node relay behind a counter, watched with the app's own modules. The harness
// is the stand-in one, so no model is called and nothing leaves this computer.

const idleMinutes = Number(process.env.MEASURE_IDLE_MINUTES ?? 30);
const offlineSeconds = Number(process.env.MEASURE_OFFLINE_SECONDS ?? 270);
const token = "throwaway-measurement-token";
const marker = "LEAKCHECK";
const resultsFile = process.env.MEASURE_RESULTS ?? fileURLToPath(new URL("measurement.json", import.meta.url));

const pause = (millis: number) => new Promise<void>((resolve) => setTimeout(resolve, millis));
const until = async <Value>(read: () => Value | null | Promise<Value | null>, what: string): Promise<Value> => {
  for (let attempt = 0; attempt < 600; attempt += 1) {
    const value = await read();
    if (value !== null) return value;
    await pause(50);
  }
  throw new Error(`Timed out waiting for ${what}`);
};

const folders: string[] = [];
const machine = (computerName: string, relayOrigin: string) => {
  const directory = mkdtempSync(join(tmpdir(), "outlore-measure-"));
  folders.push(directory);
  return serviceLayer({
    computerName,
    filename: join(directory, "outlore.sqlite"),
    harness: fakeHarnessLayer("200 millis"),
    homeFolder: directory,
    relayOrigin,
    release: "development",
    scratchRoot: join(directory, "missions"),
  });
};

const mission = (text: string) =>
  ({
    _tag: "StartMission",
    effort: "default",
    model: "default",
    requestId: crypto.randomUUID(),
    text,
    workspacePath: null,
  }) as const;

const program = Effect.gen(function* () {
  const relay = yield* startNodeRelay();
  const counter = yield* Effect.acquireRelease(
    Effect.promise(() => startCountingRelay(relay.port)),
    (started) => Effect.sync(started.close),
  );
  const studio = yield* Layer.build(machine("Studio", counter.origin));
  const desk = yield* Layer.build(machine("Desk", counter.origin));
  const { port } = yield* serveLoopback({ port: 0, token }).pipe(Effect.provideContext(desk));
  const endpoint = `ws://127.0.0.1:${port}/?token=${token}`;
  const ask =
    (context: typeof studio) =>
    <R extends Parameters<Service["Service"]["handle"]>[0]>(request: R) =>
      Effect.runPromise(
        Effect.gen(function* () {
          return yield* (yield* Service).handle(request);
        }).pipe(Effect.provideContext(context)),
      );
  const onStudio = ask(studio);
  const onDesk = ask(desk);

  yield* Effect.promise(() => onStudio({ _tag: "SetRemoteAccess", isEnabled: true }));
  const presence = yield* HostPresence.pipe(Effect.provideContext(studio));
  yield* Stream.runHead(Stream.filter(presence.statusChanges, (status) => status === "Connected"));
  const { code } = (yield* Effect.promise(() => onStudio({ _tag: "CreatePairingCode" }))) as { code: string };
  const host = (yield* Effect.promise(() => onDesk({ _tag: "AddHost", code, deviceName: "Desk" }))) as { id: string };

  yield* Effect.promise(() => measure({ counter, endpoint, hostId: host.id, onStudio }));
});

/** The app side: the selected computer is the desk, and the studio is watched. */
const measure = async (world: {
  readonly counter: Awaited<ReturnType<typeof startCountingRelay>>;
  readonly endpoint: string;
  readonly hostId: string;
  readonly onStudio: (request: never) => Promise<unknown>;
}) => {
  const { counter, hostId } = world;
  const onStudio = world.onStudio as (request: object) => Promise<unknown>;
  await pause(2_000);

  const selected = await ServiceClient.connectThrough(socketTransport(world.endpoint), null);
  const store = createRealmStore(
    {
      client: selected,
      hostId: null,
      hostName: "Desk",
      isReachable: true,
      knownHostKeys: new Set(["local", hostId]),
      onChooseHost: () => {},
    },
    createMemoryCardStorage(),
  );
  store.start();
  const deskCounts = new Map<string, number>();
  const stopDeskCounts = followNeedsOwner(selected, ["iskios" as never], (id, count) => deskCounts.set(id, count));

  const watchFrames: string[] = [];
  const watchTransport: OpenTransport = (handlers) =>
    socketTransport(hostEndpointOf(world.endpoint, hostId, "watch"))({
      ...handlers,
      onText: (data) => {
        watchFrames.push(String(data));
        handlers.onText(data);
      },
    });
  const watcher = createHostWatcher({
    onReport: (report) => store.applyWatch(report.isReachable ? { ...report, hostName: "Studio" } : report),
    openTransport: () => watchTransport,
  });

  const key = `${hostId}/iskios`;
  const labels = () => {
    const value = store.getSnapshot();
    const needsOwner = needsOwnerWithLive(value.needsOwner, "local", deskCounts as never);
    return crestPillRealmsOf(value.realms, { hostFailures: value.hostFailures, needsOwner }).map(crestLabelOf);
  };

  /** What the counter saw since `from`: connections opened and messages, by who sent them to the relay. */
  const seenSince = (from: number) => {
    const messages = counter.messages.filter((message) => message.at >= from);
    const count = (role: string, direction: string, kind: string) =>
      messages.filter((message) => message.role === role && message.direction === direction && message.kind === kind)
        .length;
    return {
      clientConnections: counter.connections.filter((one) => one.role === "client" && one.openedAt >= from).length,
      clientToRelayBinary: count("client", "toRelay", "binary"),
      clientToRelayText: count("client", "toRelay", "text"),
      hostConnections: counter.connections.filter((one) => one.role === "host" && one.openedAt >= from).length,
      hostToRelayBinary: count("host", "toRelay", "binary"),
      hostToRelayText: count("host", "toRelay", "text"),
      relayToClientBinary: count("client", "fromRelay", "binary"),
      relayToClientText: count("client", "fromRelay", "text"),
    };
  };

  // 1. Opening the link.
  const openedAt = Date.now();
  watcher.setHosts([hostId]);
  await until(() => (store.getSnapshot().needsOwner.get(key) === 0 ? true : null), "the watch answer");
  await pause(3_000);
  const opening = seenSince(openedAt);

  // 2. A change on the studio that needs the owner (acceptance 13).
  const askedAt = Date.now();
  const approval = JSON.stringify({ action: `${marker} push the release`, command: `echo ${marker}` });
  await onStudio(mission(`${marker} approval\nask ${approval}`));
  await until(() => (store.getSnapshot().needsOwner.get(key) === 1 ? true : null), "the dot");
  await pause(8_000);
  const countUp = seenSince(askedAt);
  const labelsWithRequest = labels();

  // 3. A change that does not alter what needs the owner.
  const quietAt = Date.now();
  await onStudio(mission(`${marker} quiet work`));
  await pause(12_000);
  const unchangedCount = seenSince(quietAt);

  const tags = watchFrames.map((frame) => (JSON.parse(frame) as { _tag: string })._tag);
  // A screen is a watch session only from its WatchRealms: what the host sent it before the answer is kept apart.
  const answerIndex = tags.indexOf("Success");
  const screen = JSON.stringify(
    store.getSnapshot(),
    (_name, value) => (value instanceof Map ? [...value] : value) as unknown,
  );
  const isolation = {
    deskInboxCount: deskCounts.get("iskios") ?? null,
    markerInScreenState: screen.includes(marker),
    markerInWatchFrames: watchFrames.some((frame) => frame.includes(marker)),
    watchFramesAfterAnswer: tags.slice(answerIndex),
    watchFramesBeforeAnswer: watchFrames.slice(0, answerIndex),
  };
  console.log("open", opening, "up", countUp, "unchanged", unchangedCount, labelsWithRequest, isolation);

  // 4. The link left alone.
  const idleFrom = Date.now();
  await pause(idleMinutes * 60_000);
  const idleSeconds = Math.round((Date.now() - idleFrom) / 1000);
  const idle = seenSince(idleFrom);
  const pingTimes = counter.messages
    .filter((message) => message.at >= openedAt && message.role === "client" && message.text === "ping")
    .map((message) => message.at);
  const pingGapsSeconds = pingTimes.slice(1).map((at, index) => Math.round((at - (pingTimes[index] ?? at)) / 100) / 10);

  // 5. The owner answers on the studio: the dot goes.
  const answeredAt = Date.now();
  const [question] = (await onStudio({ _tag: "ListOpenQuestions" })) as Array<{ id: string }>;
  await onStudio({ _tag: "AnswerQuestion", answer: "Deny", message: null, questionId: question?.id });
  await until(() => (store.getSnapshot().needsOwner.get(key) === 0 ? true : null), "the dot to go");
  await pause(8_000);
  const countDown = seenSince(answeredAt);
  const labelsAfterAnswer = labels();

  // 6. The studio stops accepting devices: unreachable (acceptance 3), tried again at a growing pace.
  const offlineFrom = Date.now();
  await onStudio({ _tag: "SetRemoteAccess", isEnabled: false });
  await until(() => (store.getSnapshot().hostFailures.has(hostId) ? true : null), "the failure");
  await pause(offlineSeconds * 1000);
  const offline = seenSince(offlineFrom);
  const retryAtSeconds = counter.connections
    .filter((one) => one.role === "client" && one.openedAt >= offlineFrom)
    .map((one) => Math.round((one.openedAt - offlineFrom) / 100) / 10);
  const labelsOffline = labels();
  const hasCountOffline = store.getSnapshot().needsOwner.has(key);

  watcher.dispose();
  stopDeskCounts();
  store.dispose();
  selected.close();

  const results = {
    countDown,
    countUp,
    hasCountOffline,
    idle,
    idleSeconds,
    isolation,
    labelsAfterAnswer,
    labelsOffline,
    labelsWithRequest,
    measuredAt: new Date(openedAt).toISOString(),
    offline,
    offlineSeconds,
    opening,
    pingGapsSeconds,
    pings: pingTimes.length,
    retryAtSeconds,
    unchangedCount,
  };
  writeFileSync(resultsFile, `${JSON.stringify(results, null, 2)}\n`);
  console.log(results);

  expect(labelsWithRequest).toEqual(["Iskios — Desk", "Iskios — Studio, needs you"]);
  expect(isolation.markerInScreenState).toBe(false);
  expect(isolation.markerInWatchFrames).toBe(false);
  expect(isolation.watchFramesAfterAnswer.every((tag) => tag === "Success" || tag === "RealmWatch")).toBe(true);
  // Before the answer, at most the change notice of the device's own arrival (a sequence number, nothing of the work)
  // and the first count's own push, which carries what the answer carries.
  for (const frame of isolation.watchFramesBeforeAnswer)
    expect(["Changed", "RealmWatch"]).toContain((JSON.parse(frame) as { _tag: string })._tag);
  expect(unchangedCount.hostToRelayBinary).toBe(0);
  expect(labelsAfterAnswer).toEqual(["Iskios — Desk", "Iskios — Studio"]);
  expect(labelsOffline[1]).toContain("(unreachable: ");
  expect(hasCountOffline).toBe(false);
};

describe("measuring one watch link on the local Node relay", () => {
  it("counts what it sends and shows what it brings", async () => {
    try {
      await Effect.runPromise(Effect.scoped(program));
    } finally {
      for (const directory of folders.splice(0)) rmSync(directory, { force: true, recursive: true });
    }
  });
});

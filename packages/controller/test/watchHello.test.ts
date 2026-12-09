import { describe, expect, it } from "@effect/vitest";
import { encodeHostReply, type HostReply, openResponder, roomPrologue } from "@outlore/channel";
import { Effect } from "effect";
import { resumeHost } from "../src/index.ts";
import { room, settings, world } from "./fixtures/standInHost.ts";

// A watch link says so in its hello (realm-workspaces, Batch 5, ADR 0034), so that its host never treats it as a full
// screen; a host of an earlier release, which closes on a hello it cannot read, still ends the link as another release.

/** A stand-in host that answers each hello as `answer` says, or closes the channel when it says null. */
const standInHost = (answer: (hello: Record<string, unknown>) => HostReply | null) => {
  const hellos: Array<Record<string, unknown>> = [];
  const onClient = (
    carrier: Parameters<Parameters<typeof world>[0]>[0],
    host: Parameters<Parameters<typeof world>[0]>[1],
  ) => {
    void Effect.runPromise(openResponder(carrier, host, roomPrologue(room))).then((channel) => {
      channel.onText((text) => {
        const hello = JSON.parse(text) as Record<string, unknown>;
        hellos.push(hello);
        const reply = answer(hello);
        if (reply === null) channel.close();
        else channel.sendText(encodeHostReply(reply));
      });
    });
  };
  return { hellos, onClient };
};

describe("opening a watch link", () => {
  it.live("says in its resume hello that it watches", () =>
    Effect.scoped(
      Effect.gen(function* () {
        const host = standInHost(() => ({ hostName: "Host", release: settings.release, t: "resumed" }));
        const { store } = yield* world(host.onClient);
        const opened = yield* resumeHost(store, "host", settings, { isWatching: true });
        opened.channel.close();
        expect(host.hellos).toEqual([{ deviceId: "device", isWatching: true, t: "resume", token: "token" }]);
      }),
    ),
  );

  it.live("leaves a full link's resume hello as every release reads it", () =>
    Effect.scoped(
      Effect.gen(function* () {
        const host = standInHost(() => ({ hostName: "Host", release: settings.release, t: "resumed" }));
        const { store } = yield* world(host.onClient);
        const opened = yield* resumeHost(store, "host", settings);
        opened.channel.close();
        expect(host.hellos).toEqual([{ deviceId: "device", t: "resume", token: "token" }]);
      }),
    ),
  );

  it.live("ends as another release when a host of an earlier release cannot read the watch hello", () =>
    Effect.scoped(
      Effect.gen(function* () {
        // An earlier host closes on the unknown `isWatching` key and answers the release probe with `other-release`.
        const host = standInHost((hello) =>
          "isWatching" in hello ? null : { reason: "other-release", release: "earlier", t: "refused" },
        );
        const { store } = yield* world(host.onClient);
        const failure = yield* Effect.flip(resumeHost(store, "host", settings, { isWatching: true }));
        expect(failure).toMatchObject({ kind: "otherRelease", message: expect.stringContaining("earlier") });
        expect(host.hellos.map((hello) => hello.t)).toEqual(["resume", "pair"]);
      }),
    ),
  );

  it.live("probes release without sending a plain resume when a same-release host closes the watch hello", () =>
    Effect.scoped(
      Effect.gen(function* () {
        const host = standInHost((hello) => ("isWatching" in hello ? null : { reason: "code-invalid", t: "refused" }));
        const { store } = yield* world(host.onClient);
        const failure = yield* Effect.flip(resumeHost(store, "host", settings, { isWatching: true }));
        expect(failure.kind).toBe("couldNotOpen");
        expect(host.hellos.map((hello) => hello.t)).toEqual(["resume", "pair"]);
      }),
    ),
  );
});

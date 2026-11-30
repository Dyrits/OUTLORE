import { describe, expect, it } from "@effect/vitest";
import { Effect, Layer } from "effect";
import { type ConnectorBackend, ConnectorBackends } from "../../src/connectors/backend.ts";
import { type CatalogEntry, entryAtInstance, parseInstanceUrl } from "../../src/connectors/catalog.ts";
import { Service } from "../../src/index.ts";
import { calendarEntry, failureOf } from "../fixtures/connectorBackend.ts";
import { inWorld, untilIdle } from "../fixtures/connectorWorld.ts";
import { call, startMission } from "../fixtures/service.ts";

/** A connector that can sit on the owner's own server, as GitLab does. */
const selfHostable: CatalogEntry = {
  ...calendarEntry,
  backend: { _tag: "Http", header: "authorization", prefix: "Bearer ", url: "https://git.example/api/v4/mcp" },
  instance: { defaultUrl: "https://git.example", path: "/api/v4/mcp" },
};

describe("the address of a connector's own server", () => {
  it("keeps an https address without its trailing slash, with a path prefix when the server sits under one", () => {
    expect(parseInstanceUrl(selfHostable, "https://gitlab.corp.test")).toBe("https://gitlab.corp.test");
    expect(parseInstanceUrl(selfHostable, "  https://gitlab.corp.test/  ")).toBe("https://gitlab.corp.test");
    expect(parseInstanceUrl(selfHostable, "https://corp.test/gitlab/")).toBe("https://corp.test/gitlab");
    expect(parseInstanceUrl(selfHostable, "https://gitlab.corp.test:8443")).toBe("https://gitlab.corp.test:8443");
  });

  it("refuses what could send a key somewhere unintended or is not a server address", () => {
    for (const address of [
      "http://gitlab.corp.test",
      "gitlab.corp.test",
      "https://user:secret@gitlab.corp.test",
      "https://gitlab.corp.test?next=1",
      "https://gitlab.corp.test#frag",
      "ftp://gitlab.corp.test",
      "",
    ])
      expect(parseInstanceUrl(selfHostable, address), address).toBeNull();
  });

  it("is refused for a connector that has no server of its own to choose", () => {
    expect(parseInstanceUrl(calendarEntry, "https://gitlab.corp.test")).toBeNull();
  });

  it("puts the entry's MCP path after the address, and leaves the entry alone with no address", () => {
    const moved = entryAtInstance(selfHostable, "https://gitlab.corp.test");
    expect(moved.backend).toMatchObject({ url: "https://gitlab.corp.test/api/v4/mcp" });
    expect(entryAtInstance(selfHostable, null)).toBe(selfHostable);
  });
});

/** The same connector with an OAuth browser sign-in, as GitLab has. */
const oauthSelfHostable: CatalogEntry = {
  ...selfHostable,
  backend: {
    _tag: "Http",
    header: "authorization",
    oauth: { clientName: "Outlore" },
    prefix: "Bearer ",
    url: "https://git.example/api/v4/mcp",
  },
};

const cardOf = () =>
  call({ _tag: "ListConnectors" }).pipe(Effect.map((cards) => cards.find((card) => card.id === "calendar")));

/** Backends that note the address each connector's server was opened at. */
const noting = (urls: Array<string>) => {
  const backend: ConnectorBackend = {
    call: () => Effect.fail(failureOf("Failed")),
    close: Effect.void,
    listTools: () => Effect.succeed([]),
  };
  return Layer.succeed(ConnectorBackends, {
    open: (entry) => {
      if (entry.backend._tag === "Http") urls.push(entry.backend.url);
      return Effect.succeed(backend);
    },
  });
};

describe("installing a connector on the owner's own server", () => {
  it.live("shows the default address before, keeps the chosen one, and reaches the server there", () => {
    const urls: Array<string> = [];
    return inWorld({ backends: noting(urls), entries: [selfHostable] }, () =>
      Effect.gen(function* () {
        expect((yield* cardOf())?.instance).toEqual({ defaultUrl: "https://git.example", url: "https://git.example" });
        yield* call({
          _tag: "InstallConnector",
          connectorId: "calendar",
          hasConfirmedNotice: true,
          instanceUrl: "https://gitlab.corp.test/",
        });
        expect((yield* cardOf())?.instance).toEqual({
          defaultUrl: "https://git.example",
          url: "https://gitlab.corp.test",
        });
        expect(urls).toEqual(["https://gitlab.corp.test/api/v4/mcp"]);
      }),
    );
  });

  it.live("reaches the default address when none is given", () => {
    const urls: Array<string> = [];
    return inWorld({ backends: noting(urls), entries: [selfHostable] }, () =>
      Effect.gen(function* () {
        yield* call({ _tag: "InstallConnector", connectorId: "calendar", hasConfirmedNotice: true });
        expect((yield* cardOf())?.instance).toEqual({ defaultUrl: "https://git.example", url: "https://git.example" });
        expect(urls).toEqual(["https://git.example/api/v4/mcp"]);
      }),
    );
  });

  it.live("lets only the host itself choose the address, so a paired device cannot point a sign-in elsewhere", () =>
    inWorld({ backends: noting([]), entries: [selfHostable] }, () =>
      Effect.gen(function* () {
        const service = yield* Service;
        const refused = yield* Effect.flip(
          service.handle(
            {
              _tag: "InstallConnector",
              connectorId: "calendar",
              hasConfirmedNotice: true,
              instanceUrl: "https://gitlab.corp.test",
            },
            { deviceId: "phone", isPairedDevice: true },
          ),
        );
        expect(refused.kind).toBe("AccessRefused");
        expect((yield* cardOf())?.state).toBe("NotInstalled");
        // The default address stays open to a paired device.
        yield* service.handle(
          { _tag: "InstallConnector", connectorId: "calendar", hasConfirmedNotice: true },
          { deviceId: "phone", isPairedDevice: true },
        );
        expect((yield* cardOf())?.instance).toEqual({ defaultUrl: "https://git.example", url: "https://git.example" });
      }),
    ),
  );

  it.live("refuses an unsafe address, and an address for a connector that has no server of its own", () =>
    inWorld({ entries: [selfHostable, { ...calendarEntry, id: "plain", name: "Plain" }] }, () =>
      Effect.gen(function* () {
        for (const instanceUrl of ["http://gitlab.corp.test", "https://u:p@gitlab.corp.test", "nonsense"])
          expect(
            yield* Effect.flip(
              call({ _tag: "InstallConnector", connectorId: "calendar", hasConfirmedNotice: true, instanceUrl }),
            ),
            instanceUrl,
          ).toMatchObject({ kind: "InvalidInput" });
        expect(
          yield* Effect.flip(
            call({
              _tag: "InstallConnector",
              connectorId: "plain",
              hasConfirmedNotice: true,
              instanceUrl: "https://gitlab.corp.test",
            }),
          ),
        ).toMatchObject({ kind: "InvalidInput" });
        expect((yield* cardOf())?.state).toBe("NotInstalled");
      }),
    ),
  );
});

/** Notes every address the sign-in asks for, and answers each with an error so the sign-in stops at its first step. */
const withNotedFetch = (asked: Array<string>) =>
  Effect.acquireRelease(
    Effect.sync(() => {
      const original = globalThis.fetch;
      globalThis.fetch = (input) => {
        asked.push(String(input));
        return Promise.resolve(new Response("", { status: 404 }));
      };
      return original;
    }),
    (original) =>
      Effect.sync(() => {
        globalThis.fetch = original;
      }),
  );

describe("a connector on the owner's own server after install", () => {
  it.live("signs in at the address chosen at install, not at the default one", () =>
    Effect.scoped(
      Effect.gen(function* () {
        const asked: Array<string> = [];
        yield* withNotedFetch(asked);
        yield* inWorld({ backends: noting([]), entries: [oauthSelfHostable] }, () =>
          Effect.gen(function* () {
            yield* call({
              _tag: "InstallConnector",
              connectorId: "calendar",
              hasConfirmedNotice: true,
              instanceUrl: "https://gitlab.corp.test",
            });
            yield* Effect.flip(call({ _tag: "SignInConnector", connectorId: "calendar" }));
            expect(asked.length).toBeGreaterThan(0);
            for (const url of asked) expect(url.startsWith("https://gitlab.corp.test/")).toBe(true);
          }),
        );
      }),
    ),
  );

  it.live("reaches the server at that address when a thread calls one of its tools", () => {
    const opened: Array<string> = [];
    const called: Array<string> = [];
    const backends = Layer.succeed(ConnectorBackends, {
      open: (entry) => {
        if (entry.backend._tag === "Http") opened.push(entry.backend.url);
        const backend: ConnectorBackend = {
          call: (name) =>
            Effect.sync(() => {
              called.push(name);
              return "Standup";
            }),
          close: Effect.void,
          listTools: () =>
            Effect.succeed([{ description: "Lists events.", inputSchema: { type: "object" }, name: "list-events" }]),
        };
        return Effect.succeed(backend);
      },
    });
    return inWorld({ backends, entries: [selfHostable] }, () =>
      Effect.gen(function* () {
        yield* call({
          _tag: "InstallConnector",
          connectorId: "calendar",
          hasConfirmedNotice: true,
          instanceUrl: "https://gitlab.corp.test",
        });
        const started = yield* startMission({ text: 'call calendar__list-events {"day":"2026-11-19"}' });
        yield* untilIdle(started.missionId);
        expect(called).toEqual(["list-events"]);
        expect(new Set(opened)).toEqual(new Set(["https://gitlab.corp.test/api/v4/mcp"]));
      }),
    );
  });

  it.live("reaches the new address when it is removed and installed again with another one", () => {
    const urls: Array<string> = [];
    return inWorld({ backends: noting(urls), entries: [selfHostable] }, () =>
      Effect.gen(function* () {
        const installAt = (instanceUrl: string) =>
          call({ _tag: "InstallConnector", connectorId: "calendar", hasConfirmedNotice: true, instanceUrl });
        yield* installAt("https://gitlab.corp.test");
        yield* call({ _tag: "RemoveConnector", connectorId: "calendar" });
        yield* installAt("https://gitlab.other.test");
        expect(urls).toEqual(["https://gitlab.corp.test/api/v4/mcp", "https://gitlab.other.test/api/v4/mcp"]);
        expect((yield* cardOf())?.instance).toEqual({
          defaultUrl: "https://git.example",
          url: "https://gitlab.other.test",
        });
      }),
    );
  });
});

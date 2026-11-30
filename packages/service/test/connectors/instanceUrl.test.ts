import { describe, expect, it } from "@effect/vitest";
import { Effect, Layer } from "effect";
import { type ConnectorBackend, ConnectorBackends } from "../../src/connectors/backend.ts";
import { type CatalogEntry, entryAtInstance, instanceUrlOf } from "../../src/connectors/catalog.ts";
import { calendarEntry, failureOf } from "../fixtures/connectorBackend.ts";
import { inWorld } from "../fixtures/connectorWorld.ts";
import { call } from "../fixtures/service.ts";

/** A connector that can sit on the owner's own server, as GitLab does. */
const selfHostable: CatalogEntry = {
  ...calendarEntry,
  backend: { _tag: "Http", header: "authorization", prefix: "Bearer ", url: "https://git.example/api/v4/mcp" },
  instance: { defaultUrl: "https://git.example", path: "/api/v4/mcp" },
};

describe("the address of a connector's own server", () => {
  it("keeps an https address without its trailing slash, with a path prefix when the server sits under one", () => {
    expect(instanceUrlOf(selfHostable, "https://gitlab.corp.test")).toBe("https://gitlab.corp.test");
    expect(instanceUrlOf(selfHostable, "  https://gitlab.corp.test/  ")).toBe("https://gitlab.corp.test");
    expect(instanceUrlOf(selfHostable, "https://corp.test/gitlab/")).toBe("https://corp.test/gitlab");
    expect(instanceUrlOf(selfHostable, "https://gitlab.corp.test:8443")).toBe("https://gitlab.corp.test:8443");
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
      expect(instanceUrlOf(selfHostable, address), address).toBeNull();
  });

  it("is refused for a connector that has no server of its own to choose", () => {
    expect(instanceUrlOf(calendarEntry, "https://gitlab.corp.test")).toBeNull();
  });

  it("puts the entry's MCP path after the address, and leaves the entry alone with no address", () => {
    const moved = entryAtInstance(selfHostable, "https://gitlab.corp.test");
    expect(moved.backend).toMatchObject({ url: "https://gitlab.corp.test/api/v4/mcp" });
    expect(entryAtInstance(selfHostable, null)).toBe(selfHostable);
  });
});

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

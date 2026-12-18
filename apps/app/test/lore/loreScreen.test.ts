import { type LoreEntry, LoreEntryId, RealmId, type Request } from "@outlore/contracts";
import type { OpenTransport, TransportHandlers } from "@outlore/controller";
import { act, createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ServiceClient } from "../../src/foundation/client";
import { ThemeProvider } from "../../src/foundation/theme";
import { useServiceQuery } from "../../src/foundation/useServiceQuery";
import { LoreScreen } from "../../src/lore/lore";
import { loreListRequestOf } from "../../src/lore/loreRequests";
import { createMemoryCardStorage } from "../../src/realms/realmCards";
import { RealmProvider } from "../../src/realms/realmContext";
import { createRealmStore } from "../../src/realms/realmStore";
import { flush } from "../fixtures/fakeRealmHost";
import { createStandInRoot } from "../fixtures/standInRoot";

const noop = () => {};
const longText =
  "Behind a wrapped command in a background process, a trailing semicolon-echo makes the process always report exit 0, so read the echoed line.";

const entryOf = (id: string, overrides: Partial<LoreEntry> = {}): LoreEntry => ({
  id: LoreEntryId.make(id),
  isPinned: false,
  kind: "Fact",
  lastUsedAt: 1_000,
  missionId: null,
  origin: null,
  savedAt: 1_000,
  savedByTitle: "Standards refactor",
  scope: "Workspace",
  scopeLabel: "Workspace outlore",
  state: "Active",
  strength: 0.82,
  text: longText,
  tokens: 104,
  updatedAt: 1_000,
  uses: 0,
  ...overrides,
});

/** A fake host answering the lore list with the given entries. */
const connectLoreHost = async (entries: ReadonlyArray<LoreEntry>) => {
  let handlers: TransportHandlers | null = null;
  const open: OpenTransport = (next) => {
    handlers = next;
    queueMicrotask(next.onOpen);
    return {
      close: () => {},
      isOpen: true,
      send: (raw) => {
        const frame = JSON.parse(raw) as { readonly id: string; readonly request: Request };
        queueMicrotask(() => {
          const answer =
            frame.request._tag === "ListIntel"
              ? {
                  _tag: "Success",
                  id: frame.id,
                  value: { awaiting: [], deleted: [], gauge: null, loreEntries: entries, proposals: [] },
                }
              : { _tag: "Failure", error: { kind: "NotFound", message: "No answer." }, id: frame.id };
          handlers?.onText(JSON.stringify(answer));
        });
      },
    };
  };
  return ServiceClient.connectThrough(open, "lore-host");
};

function Probe({ client }: { client: ServiceClient }) {
  useServiceQuery(
    client,
    loreListRequestOf({ realmId: RealmId.make("iskios"), scope: null, state: null, threadId: null, workspaceId: null }),
  );
  return null;
}

/** A Realm store whose active Realm the host lists, as a connected window's is, or does not list, as a stand-in is. */
const realmStoreOf = (isListed: boolean) => {
  const store = createRealmStore(
    { client: null, hostId: null, hostName: "Host", isReachable: true, knownHostKeys: null, onChooseHost: noop },
    createMemoryCardStorage(),
  );
  return { ...store, getSnapshot: () => ({ ...store.getSnapshot(), isActiveRealmListed: isListed }) };
};

const markupOf = async (entries: ReadonlyArray<LoreEntry>, isListed = false) => {
  const client = await connectLoreHost(entries);
  const root = createStandInRoot();
  root.render(createElement(Probe, { client }));
  await act(async () => {
    await flush();
  });
  root.unmount();
  const markup = renderToStaticMarkup(
    createElement(
      ThemeProvider,
      null,
      createElement(
        RealmProvider,
        { store: realmStoreOf(isListed) },
        createElement(LoreScreen, { client, onBack: noop, threadId: null, title: "All lore" }),
      ),
    ),
  );
  client.close();
  return markup;
};

describe("rendering the Lore list", () => {
  it("draws one toolbar row with the search field and the filters, and the composer closed", async () => {
    const markup = await markupOf([entryOf("one")]);
    const toolbar = ['aria-label="Search the lore"', 'aria-label="Scope"', 'aria-label="State"'];
    expect(toolbar.map((label) => markup.indexOf(label))).toEqual(
      toolbar.map((label) => markup.indexOf(label)).toSorted((first, second) => first - second),
    );
    for (const label of toolbar) expect(markup).toContain(label);
    expect(markup).not.toContain('aria-label="New lore for the Realm"');
  });

  it("offers Add lore, with the composer still closed, where the host lists the active Realm", async () => {
    const markup = await markupOf([entryOf("one")], true);
    const button = markup.match(/<[^>]*aria-label="Add lore"[^>]*>/)?.[0];
    expect(button).toContain('aria-expanded="false"');
    // The composer is never drawn unasked: only pressing Add lore opens it.
    expect(markup).not.toContain('aria-label="New lore for the Realm"');
  });

  it("offers no Add lore where the host does not list the active Realm", async () => {
    const markup = await markupOf([entryOf("one")], false);
    expect(markup).not.toContain('aria-label="Add lore"');
    expect(markup).not.toContain('aria-label="New lore for the Realm"');
  });

  it("draws each entry closed: its text and one meta line, with no action until it is opened", async () => {
    const markup = await markupOf([entryOf("one"), entryOf("two", { text: "A second entry." })]);
    expect(markup).toContain(longText);
    expect(markup).toContain("A second entry.");
    expect(markup).toContain('aria-expanded="false"');
    expect(markup).toContain("2 entries");
    for (const action of ["Edit", "History", "Delete"]) expect(markup).not.toContain(`>${action}<`);
  });
});

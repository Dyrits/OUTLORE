import { type InboxRowKind, RealmId } from "@outlore/contracts";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Dimensions } from "react-native";
import { describe, expect, it } from "vitest";
import { ThemeProvider } from "../../src/foundation/theme";
import { InboxPage } from "../../src/shell/inboxPage";
import { prime } from "../fixtures/columnHostFixtures";
import { connectFakeHost } from "../fixtures/fakeRealmHost";

const noop = () => {};
const windowOf = (width: number) => ({ fontScale: 1, height: 900, scale: 1, width });

const inboxMarkupOf = async (kinds: ReadonlyArray<InboxRowKind>): Promise<string> => {
  const host = await connectFakeHost(null, []);
  host.setInbox("iskios", kinds);
  await prime(host.client, [{ _tag: "ReadInbox", realmId: RealmId.make("iskios") }]);
  const markup = renderToStaticMarkup(
    createElement(
      ThemeProvider,
      null,
      createElement(InboxPage, {
        client: host.client,
        onOpenChannel: noop,
        onOpenMission: noop,
        onOpenThread: noop,
      }),
    ),
  );
  host.client.close();
  return markup;
};

describe("drawing the Inbox page", () => {
  it("lists what needs the owner above the unread rows, each row with why it is there", async () => {
    const markup = await inboxMarkupOf(["Unread", "Question", "Failure"]);
    expect(markup).toContain('aria-label="Show"');
    // The filters are named as the sections are, so a section's heading is the last of that name.
    const places = [
      markup.lastIndexOf(">Needs you<"),
      markup.indexOf("Item 1"),
      markup.indexOf("Item 2"),
      markup.lastIndexOf(">Unread<"),
      markup.indexOf("Item 0"),
    ];
    expect(places.every((place) => place >= 0)).toBe(true);
    expect(places).toEqual([...places].sort((current, next) => current - next));
    expect(markup).toContain('aria-label="Item 1, Asks you, Borderlands"');
    expect(markup).toContain('aria-label="Item 0, 1 new, Borderlands"');
  });

  it("says that nothing needs the owner while the Inbox is empty", async () => {
    const markup = await inboxMarkupOf([]);
    expect(markup).toContain("Nothing needs you.");
    expect(markup).toContain("What needs you and unread messages in this Realm appear here.");
    expect(markup).not.toContain("All clear");
  });
});

describe("drawing the Inbox as a mailbox", () => {
  it("keeps the list on the left and an empty preview on the right in a wide window, until a row is selected", async () => {
    Dimensions.set({ window: windowOf(1600) });
    const markup = await inboxMarkupOf(["Question", "Failure"]);
    expect(markup).toContain("Needs you");
    expect(markup).toContain('aria-label="Inbox preview"');
    expect(markup).toContain("Select a conversation to read and reply here.");
    // Only a selection opens a conversation: none is drawn, and no row claims to be selected yet.
    expect(markup).not.toContain('aria-current="true"');
  });

  it("stays a plain list in a narrow window, where a press opens the conversation itself", async () => {
    Dimensions.set({ window: windowOf(720) });
    const markup = await inboxMarkupOf(["Question"]);
    expect(markup).toContain("Needs you");
    expect(markup).not.toContain('aria-label="Inbox preview"');
    expect(markup).not.toContain("Select a conversation");
  });
});

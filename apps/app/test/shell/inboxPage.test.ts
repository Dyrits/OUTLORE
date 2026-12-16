import { type InboxRowKind, RealmId } from "@outlore/contracts";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ThemeProvider } from "../../src/foundation/theme";
import { InboxPage } from "../../src/shell/inboxPage";
import { prime } from "../fixtures/columnHostFixtures";
import { connectFakeHost } from "../fixtures/fakeRealmHost";

const noop = () => {};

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
    const places = ["2 need you, 1 unread conversation", "Needs you", "Item 1", "Item 2", ">Unread<", "Item 0"].map(
      (text) => markup.indexOf(text),
    );
    expect(places.every((place) => place >= 0)).toBe(true);
    expect(places).toEqual([...places].sort((current, next) => current - next));
    expect(markup).toContain('aria-label="Item 1, Asks you, Borderlands"');
    expect(markup).toContain('aria-label="Item 0, 1 new, Borderlands"');
  });

  it("says that nothing needs the owner, with no count, while the Inbox is empty", async () => {
    const markup = await inboxMarkupOf([]);
    expect(markup).toContain("Nothing needs you.");
    expect(markup).toContain("What needs you and unread messages in this Realm appear here.");
    expect(markup).not.toContain("All clear");
    expect(markup).not.toContain("need you,");
  });
});

import {
  type MissionId,
  type MissionSummary,
  type RealmActivity,
  type RealmActivityRow,
  RealmId,
  type ThreadId,
  type WorkspaceChoice,
  type WorkspaceId,
} from "@outlore/contracts";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ServiceClient } from "../../src/foundation/client";
import type { DeviceStorage } from "../../src/foundation/deviceStorage";
import { ThemeProvider } from "../../src/foundation/theme";
import { wideQuickOpenActions } from "../../src/shell/quickOpen/quickOpenActions";
import { RealmSidebar } from "../../src/shell/realmSidebar";
import { ActivitySection } from "../../src/shell/realmSidebar/activitySection";
import { BottomBar } from "../../src/shell/realmSidebar/bottomBar";
import { readSidebarView, saveSidebarView } from "../../src/shell/realmSidebar/sidebarViewStore";

const workspaceId = (value: string) => value as WorkspaceId;
const missionId = (value: string) => value as MissionId;
const threadId = (value: string) => value as ThreadId;
const noop = () => {};
const zeroTokens = { cacheCreation: 0, cacheRead: 0, input: 0, output: 0 };

const fakeClient = {
  request: () => Promise.resolve(null),
  subscribe: () => () => {},
} as unknown as ServiceClient;

const workspaceChoice = (id: string, name: string, pinnedAt: number | null = null): WorkspaceChoice => ({
  id: workspaceId(id),
  name,
  path: `/code/${name.toLowerCase()}`,
  pinnedAt,
});

const missionFixture = (
  id: string,
  title: string,
  outpost: { readonly id: string; readonly name: string } | null,
  lastActivityAt: number,
): MissionSummary => ({
  budget: { limits: { cost: null, tokens: null }, spent: { cost: 0, tokens: 0 } },
  consumption: { earlierTurns: 0, estimated: 0, reported: 0, tokens: zeroTokens, turns: 1, unpricedTurns: 0 },
  harness: "claude",
  id: missionId(id),
  isEmpty: false,
  isTitleByUser: true,
  lastActivityAt,
  lastExchange: { owner: null, reply: null },
  model: "default",
  prompt: null,
  ritual: null,
  runningCount: 0,
  state: "Resting",
  threadCount: 1,
  title,
  topThreadId: threadId(`top-${id}`),
  usage: zeroTokens,
  workspaceId: outpost === null ? null : workspaceId(outpost.id),
  workspaceName: outpost === null ? null : outpost.name,
});

describe("wide RealmSidebar (task 26)", () => {
  it("renders Realm header, the named rows, the Tree/Status switch, Outposts tree, Borderlands, and bottom bar", () => {
    const html = renderToStaticMarkup(
      createElement(
        ThemeProvider,
        null,
        createElement(RealmSidebar, {
          client: fakeClient,
          crest: { number: 6 },
          hostName: "Mac Studio",
          inboxCount: 4,
          missions: [missionFixture("m1", "Fix sidebar", { id: "w1", name: "Outlore" }, 500)],
          onNewOutpost: noop,
          onOpenArchive: noop,
          onOpenBorderlands: noop,
          onOpenErrand: noop,
          onOpenInbox: noop,
          onOpenLore: noop,
          onOpenOutpost: noop,
          onOpenQuest: noop,
          onOpenQuickOpen: noop,
          onOpenReserves: noop,
          onOpenWorkshop: noop,
          onPinOutpost: noop,
          onReorderOutposts: noop,
          outposts: [workspaceChoice("w1", "Outlore", 100)],
          realmId: RealmId.make("iskios"),
          realmName: "Iskios",
        }),
      ),
    );
    expect(html).toContain("Iskios");
    expect(html).toContain("Mac Studio");
    expect(html).toContain("Search");
    expect(html).toContain("Inbox");
    expect(html).toContain(">4<");
    for (const row of ["Lore", "Reserves", "Archive"]) expect(html).toContain(`>${row}<`);
    expect(html).toContain("Outposts");
    expect(html).toContain("Tree");
    expect(html).toContain("Status");
    expect(html).toContain("Outlore");
    expect(html).toContain("Borderlands");
    expect(html).toContain("New Outpost");
    expect(html).not.toContain("Needs you");
    expect(html).not.toContain("Running");
  });

  it("persists the Outposts or Status view choice per device with Outposts as default", () => {
    const data = new Map<string, string>();
    const storage: Pick<DeviceStorage, "getItem" | "setItem"> = {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => {
        data.set(key, value);
      },
    };
    expect(readSidebarView(storage)).toBe("Outposts");
    saveSidebarView("Status", storage);
    expect(readSidebarView(storage)).toBe("Status");
    saveSidebarView("Outposts", storage);
    expect(readSidebarView(storage)).toBe("Outposts");
  });

  it("labels the wide Quick open action Open the Inbox", () => {
    expect(wideQuickOpenActions.find((action) => action.id === "open-chronicle")?.label).toBe("Open the Inbox");
  });

  const barMarkup = (): string =>
    renderToStaticMarkup(
      createElement(
        ThemeProvider,
        null,
        createElement(BottomBar, {
          crests: null,
          onAddRealm: noop,
          onOpenWorkshop: noop,
        }),
      ),
    );

  it("draws the Workshop by name and New Realm, leaving Lore and the Archive to the rows above", () => {
    const html = barMarkup();
    for (const label of ["Workshop", "New Realm"]) expect(html).toContain(`aria-label="${label}"`);
    expect(html).toContain(">Workshop<");
    expect(html).not.toContain('aria-label="Lore"');
    expect(html).not.toContain("Chronicler");
    expect(html).not.toContain("Workshop menu");
  });

  it("leaves the sidebar's toggle off the bar", () => {
    expect(barMarkup()).not.toContain("Toggle sidebar");
  });

  it("keeps ActivitySection rendering cleanly for the phone side menu", () => {
    const row: RealmActivityRow = {
      errandCount: 0,
      isErrand: false,
      missionId: missionId("m1"),
      outpostId: workspaceId("w1"),
      outpostName: "Outlore",
      since: 100,
      state: "Attention",
      threadId: threadId("t1"),
      title: "Waiting quest",
    };
    const activity: RealmActivity = { needsYou: [row], running: [] };
    const html = renderToStaticMarkup(
      createElement(ThemeProvider, null, createElement(ActivitySection, { activity, now: 200, onOpenRow: noop })),
    );
    expect(html).toContain("Needs you");
    expect(html).toContain("Waiting quest");
  });
});
